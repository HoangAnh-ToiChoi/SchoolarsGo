import { DOMESTIC_COUNTRY_SPELLINGS, ANY_DEGREE } from '~/constants/scholarshipVocabulary.js';
import { openDeadlineFilter, toStoredDeadline } from '~/utils/deadline.js';
import { parseSearch } from '~/utils/scholarship/scholarshipSearch.js';
import { canonicalCountry, canonicalCoverage, isAnyDegreeWish } from '~/utils/scholarship/scholarshipVocabulary.js';

// ilike không có ký tự đại diện = so bằng không phân biệt hoa thường ("vietnam", "VIỆT NAM" vẫn là trong nước)
const DOMESTIC_FILTER = DOMESTIC_COUNTRY_SPELLINGS.map(c => `country.ilike."${c}"`).join(',');

/** Chỉ giữ học bổng đang mở: chưa bị tắt và chưa quá hạn theo ngày VN (chưa rõ hạn thì vẫn mở). Dùng cho mọi truy vấn đọc công khai. */
function onlyOpen(q) {
  const stillOpen = openDeadlineFilter();
  return q.eq('is_active', true).or(stillOpen);
}

/**
 * Thứ tự chung của mọi danh sách học bổng: điểm liên quan cao trước, cùng điểm thì hạn gần trước, chưa rõ hạn xuống cuối.
 * `id` chốt thứ tự khi cả hai bằng nhau: thiếu nó thì DB xếp mỗi lần một kiểu, học bổng lặp ở trang sau và học bổng khác bị sót.
 */
function orderByRelevance(q) {
  return q
    .order('relevance_score', { ascending: false })
    .order('deadline', { ascending: true, nullsFirst: false })
    .order('id', { ascending: true });
}

// Giá trị chỉ có chữ / số thì ghép thẳng; còn lại (phẩy, ngoặc, chấm, nháy…) bọc nháy kép theo cú pháp PostgREST
const PLAIN_OR_VALUE = /^[A-Za-z0-9]+$/;

/** Bọc một giá trị đưa vào .or(): escape gạch chéo ngược và nháy kép để giá trị không tách thành điều kiện mới. */
function quoteOrValue(value) {
  const escaped = String(value).replace(/[\\"]/g, '\\$&');
  return `"${escaped}"`;
}

/**
 * Điều kiện .or() cho mong muốn bậc học: bậc X gồm cả học bổng 'Any'; mong muốn 'Any' (hoặc trống) không lọc → null.
 * Không dựa riêng vào zod ở route: nơi gọi quên kiểm (chat.model) gửi "Master,id.eq.1" cũng không thêm được điều kiện
 */
function degreeWishFilter(wantedDegree) {
  if (isAnyDegreeWish(wantedDegree)) return null;

  const text = String(wantedDegree);
  const value = PLAIN_OR_VALUE.test(text) ? text : quoteOrValue(text);
  return `degree.eq.${value},degree.eq.${ANY_DEGREE}`;
}

function filterScope(q, scope) {
  // Chưa có cột scope: "Trong nước" = quốc gia là Việt Nam, còn lại là du học.
  // Lọc ở DB (không lọc ở frontend) để phân trang và tổng số đúng.
  if (scope === 'domestic') return q.or(DOMESTIC_FILTER);
  if (scope !== 'international') return q;

  let international = q;
  for (const spelling of DOMESTIC_COUNTRY_SPELLINGS) international = international.not('country', 'ilike', spelling);

  return international;
}

function filterDegree(q, wantedDegree) {
  const degreeFilter = degreeWishFilter(wantedDegree);
  return degreeFilter ? q.or(degreeFilter) : q;
}

/** Luật lọc duy nhất: trang chủ và job so khớp theo dõi cùng dùng. `q` là truy vấn Supabase trên bảng scholarships. */
function applyScholarshipFilters(q, filters) {
  // Người dùng gõ "UK", "Anh" nhưng cột lưu tên chuẩn "United Kingdom": đổi sang tên chuẩn trước khi so
  const country = canonicalCountry(filters.country) ?? filters.country;
  if (filters.country)      q = q.ilike('country', `%${country}%`);
  q = filterScope(q, filters.scope);
  q = filterDegree(q, filters.degree);
  if (filters.field)        q = q.ilike('field_of_study', `%${filters.field}%`);
  if (filters.language)     q = q.eq('language', filters.language);
  // Học bổng không ghi yêu cầu (NULL) vẫn hợp với mọi điểm; .lte() một mình sẽ loại chúng
  if (filters.min_gpa)      q = q.or(`min_gpa.is.null,min_gpa.lte.${Number(filters.min_gpa)}`);
  if (filters.min_ielts)    q = q.or(`min_ielts.is.null,min_ielts.lte.${Number(filters.min_ielts)}`);
  // Khoảng hạn nộp so theo ngày VN như cột deadline (ISO "…T17:00:00Z" = 0h hôm sau giờ VN)
  if (filters.deadline_from) q = q.gte('deadline', toStoredDeadline(filters.deadline_from));
  if (filters.deadline_to)  q = q.lte('deadline', toStoredDeadline(filters.deadline_to));
  if (filters.amount_min)   q = q.gte('amount', Number(filters.amount_min));
  if (filters.coverage)     q = q.eq('coverage', canonicalCoverage(filters.coverage) ?? filters.coverage);
  if (filters.featured === 'true' || filters.featured === true) q = q.eq('is_featured', true);
  if (filters.search)       q = filterSearch(q, filters.search);

  return q;
}

/**
 * Từ khóa đưa vào .or() của PostgREST: dấu phẩy, ngoặc trong từ khóa ("Harvard, MIT") từng làm hỏng cú pháp → 500.
 * Bọc giá trị trong nháy kép, escape dấu gạch chéo ngược và nháy kép theo cú pháp PostgREST.
 */
function searchFilter(search) {
  const pattern = quoteOrValue(`%${search}%`);
  return `title.ilike.${pattern},provider.ilike.${pattern}`;
}

/** Ô tìm kiếm: từ vựng nhận ra ("Nhật", "thạc sĩ", "toàn phần") lọc theo cột chuẩn, chữ còn lại so tên / đơn vị cấp. */
function filterSearch(q, search) {
  const { countries, degrees, coverages, text } = parseSearch(search);
  let query = q;
  if (countries.length) query = query.in('country', countries);
  // Như bộ lọc bậc học: học bổng nhận mọi bậc ('Any') vẫn hợp
  if (degrees.length)   query = query.in('degree', [...degrees, ANY_DEGREE]);
  if (coverages.length) query = query.in('coverage', coverages);
  if (text)             query = query.or(searchFilter(text));

  return query;
}

export { applyScholarshipFilters, onlyOpen, orderByRelevance, degreeWishFilter };
