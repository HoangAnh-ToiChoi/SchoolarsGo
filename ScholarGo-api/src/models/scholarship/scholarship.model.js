import getSupabase from '~/configs/supabase.js';
import * as database from '~/configs/database.config.js';
import { ELIGIBILITY_SCHOLARSHIP_COLUMNS } from '~/constants/eligibility.js';
import { applyScholarshipFilters, onlyOpen, orderByRelevance } from '~/utils/scholarship/scholarshipFilter.js';

// Cột thẻ học bổng ở danh sách (trang chủ, học bổng tương tự)
const CARD_COLUMNS = 'id, slug, title, provider, country, degree, amount, currency, coverage, deadline, language, min_gpa, image_url, is_featured';
// Trang chi tiết: đủ cột của bảng scholarships. Thêm cột mới cần hiện ở trang này thì ghi thêm vào đây
const DETAIL_COLUMNS =
  'id, slug, title, provider, country, city, university, degree, degree_source, field_of_study, amount, currency, coverage, ' +
  'deadline, intake, language, min_gpa, min_ielts, eligible_nationalities, max_age, eligibility, requirements, benefits, summary, ' +
  'application_url, image_url, is_featured, is_active, source, source_url, source_priority, relevance_score, dedup_key, ' +
  'published_at, admin_locked_at, alerts_checked_at, created_at, updated_at';
// Học bổng tương tự: text gửi AI (title, summary, field_of_study) + cột so theo luật khi AI lỗi
const SIMILAR_COLUMNS = 'id, title, summary, field_of_study, country, degree';
const FEATURED_LIMIT = 6;

class ScholarshipModel {
  /** `excludeIds`: học bổng đã xếp ở phần đầu danh sách cá nhân hóa, không trả lại lần nữa. */
  async findAll(filters = {}, limit, offset, userId = null, excludeIds = []) {
    let q = getSupabase().from('scholarships').select(CARD_COLUMNS, { count: 'exact' });
    q = onlyOpen(q);
    q = applyScholarshipFilters(q, filters);
    if (excludeIds.length > 0) q = q.not('id', 'in', `(${excludeIds.join(',')})`);
    q = orderByRelevance(q);

    const { data, count, error } = await q.range(offset, offset + limit - 1);
    if (error) throw error;

    const rows = await this.#attachSavedStatus(data || [], userId);
    return { data: rows, total: count || 0 };
  }

  async findFeatured() {
    const query = getSupabase()
      .from('scholarships')
      .select('id, slug, title, provider, country, degree, amount, currency, deadline, image_url, is_featured')
      .eq('is_featured', true);
    const open = onlyOpen(query);
    const { data, error } = await orderByRelevance(open).limit(FEATURED_LIMIT);
    if (error) throw error;
    return data || [];
  }

  /** DISTINCT ở DB qua pg: PostgREST trả tối đa 1000 dòng nên lọc trùng ở JS từng làm mất nước. */
  async findCountries() {
    const sql = `
      SELECT DISTINCT country
      FROM scholarships
      WHERE is_active = true AND country IS NOT NULL
      ORDER BY country
    `;
    const { rows } = await database.query(sql);
    return rows.map(r => r.country);
  }

  /** Tìm theo id (UUID) hoặc slug — URL trang chi tiết dùng slug, link cũ vẫn dùng id. */
  async findByIdOrSlug(idOrSlug, { isUuid }, userId = null) {
    const query = getSupabase()
      .from('scholarships')
      .select(DETAIL_COLUMNS)
      .eq(isUuid ? 'id' : 'slug', idOrSlug);
    const { data: scholarship, error } = await onlyOpen(query).maybeSingle();
    if (error) throw error;
    if (!scholarship) return null;

    const isSaved = await this.#checkSavedStatus(userId, scholarship.id);
    return { ...scholarship, is_saved: isSaved };
  }

  /** Cột xét điều kiện của một học bổng đang mở (cùng điều kiện với trang chi tiết). Không có / đã tắt / hết hạn → null. */
  async findEligibilityById(id) {
    const query = getSupabase()
      .from('scholarships')
      .select(ELIGIBILITY_SCHOLARSHIP_COLUMNS)
      .eq('id', id);
    const { data, error } = await onlyOpen(query).maybeSingle();
    if (error) throw error;

    return data;
  }

  /** Học bổng gốc của "tương tự": cột dựng text gửi AI + cột so theo luật dự phòng. Đã tắt / hết hạn → null. */
  async findSimilarSource(id) {
    const query = getSupabase()
      .from('scholarships')
      .select(SIMILAR_COLUMNS)
      .eq('id', id);
    const { data, error } = await onlyOpen(query).maybeSingle();
    if (error) throw error;

    return data;
  }

  /** Ứng viên "tương tự": học bổng đang mở khác `excludeId`, điểm liên quan cao trước. */
  async findSimilarCandidates(excludeId, limit) {
    const query = getSupabase()
      .from('scholarships')
      .select(SIMILAR_COLUMNS)
      .neq('id', excludeId);
    const open = onlyOpen(query);
    const { data, error } = await orderByRelevance(open).limit(limit);
    if (error) throw error;

    return data || [];
  }

  /** Bản ghi thẻ (cùng cột danh sách trang chủ) của các id, chỉ học bổng còn mở. Không giữ thứ tự: service tự ghép. */
  async findCardsByIds(ids) {
    if (ids.length === 0) return [];

    const query = getSupabase()
      .from('scholarships')
      .select(CARD_COLUMNS)
      .in('id', ids);
    const { data, error } = await onlyOpen(query);
    if (error) throw error;

    return data || [];
  }

  async #attachSavedStatus(rows, userId) {
    if (!userId || rows.length === 0) return rows.map(r => ({ ...r, is_saved: false }));

    const ids = rows.map(r => r.id);
    const { data, error } = await getSupabase()
      .from('saved_scholarships')
      .select('scholarship_id')
      .eq('user_id', userId)
      .in('scholarship_id', ids);
    if (error) throw error;

    const savedIds = new Set((data || []).map(r => r.scholarship_id));
    return rows.map(r => ({ ...r, is_saved: savedIds.has(r.id) }));
  }

  async #checkSavedStatus(userId, scholarshipId) {
    if (!userId) return false;

    const { data, error } = await getSupabase()
      .from('saved_scholarships')
      .select('id')
      .eq('user_id', userId)
      .eq('scholarship_id', scholarshipId)
      .maybeSingle();
    if (error) throw error;
    return !!data;
  }
}

export default new ScholarshipModel();