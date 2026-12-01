// Cách viết tên Việt Nam có thể gặp trong cột country (dữ liệu cào + nhập tay)
const DOMESTIC_COUNTRIES = ['Vietnam', 'Viet Nam', 'Việt Nam'];

/** Chỉ giữ học bổng đang mở: chưa bị tắt và chưa quá hạn (chưa rõ hạn thì vẫn mở). Dùng cho mọi truy vấn đọc công khai. */
function onlyOpen(q) {
  const now = new Date();
  return q.eq('is_active', true).or(`deadline.is.null,deadline.gte.${now.toISOString()}`);
}

/** Luật lọc duy nhất: trang chủ và job so khớp theo dõi cùng dùng. `q` là truy vấn Supabase trên bảng scholarships. */
function applyScholarshipFilters(q, filters) {
  if (filters.country)      q = q.ilike('country', `%${filters.country}%`);
  // Chưa có cột scope: "Trong nước" = quốc gia là Việt Nam, còn lại là du học.
  // Lọc ở DB (không lọc ở frontend) để phân trang và tổng số đúng.
  if (filters.scope === 'domestic')      q = q.in('country', DOMESTIC_COUNTRIES);
  if (filters.scope === 'international') q = q.not('country', 'in', `(${DOMESTIC_COUNTRIES.map(c => `"${c}"`).join(',')})`);
  if (filters.degree)       q = q.eq('degree', filters.degree);
  if (filters.field)        q = q.ilike('field_of_study', `%${filters.field}%`);
  if (filters.language)     q = q.eq('language', filters.language);
  // Học bổng không ghi yêu cầu (NULL) vẫn hợp với mọi điểm; .lte() một mình sẽ loại chúng
  if (filters.min_gpa)      q = q.or(`min_gpa.is.null,min_gpa.lte.${Number(filters.min_gpa)}`);
  if (filters.min_ielts)    q = q.or(`min_ielts.is.null,min_ielts.lte.${Number(filters.min_ielts)}`);
  if (filters.deadline_from) q = q.gte('deadline', filters.deadline_from);
  if (filters.deadline_to)  q = q.lte('deadline', filters.deadline_to);
  if (filters.amount_min)   q = q.gte('amount', Number(filters.amount_min));
  if (filters.coverage)     q = q.eq('coverage', filters.coverage);
  if (filters.featured === 'true' || filters.featured === true) q = q.eq('is_featured', true);
  if (filters.search)       q = q.or(searchFilter(filters.search));
  return q;
}

/**
 * Từ khóa đưa vào .or() của PostgREST: dấu phẩy, ngoặc trong từ khóa ("Harvard, MIT") từng làm hỏng cú pháp → 500.
 * Bọc giá trị trong nháy kép, escape dấu gạch chéo ngược và nháy kép theo cú pháp PostgREST.
 */
function searchFilter(search) {
  const escaped = search.replace(/[\\"]/g, '\\$&');
  const pattern = `"%${escaped}%"`;
  return `title.ilike.${pattern},provider.ilike.${pattern}`;
}

export { applyScholarshipFilters, onlyOpen };
