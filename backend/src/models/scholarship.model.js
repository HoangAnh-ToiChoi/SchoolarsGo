import getSupabase from '~/configs/supabase.js';
import * as database from '~/configs/database.config.js';
import { ELIGIBILITY_SCHOLARSHIP_COLUMNS } from '~/constants/eligibility.js';
import { applyScholarshipFilters, onlyOpen } from '~/utils/scholarshipFilter.js';

class ScholarshipModel {
  async findAll(filters = {}, limit, offset, userId = null) {
    let q = getSupabase().from('scholarships').select(
      'id, slug, title, provider, country, degree, amount, currency, coverage, deadline, language, min_gpa, image_url, is_featured',
      { count: 'exact' }
    );
    q = onlyOpen(q);
    q = applyScholarshipFilters(q, filters);
    q = q
      .order('relevance_score', { ascending: false })
      .order('deadline', { ascending: true, nullsFirst: false })
      .range(offset, offset + limit - 1);

    const { data, count, error } = await q;
    if (error) throw error;

    const rows = await this.#attachSavedStatus(data || [], userId);
    return { data: rows, total: count || 0 };
  }

  async findFeatured() {
    const query = getSupabase()
      .from('scholarships')
      .select('id, slug, title, provider, country, degree, amount, currency, deadline, image_url, is_featured')
      .eq('is_featured', true);
    const { data, error } = await onlyOpen(query)
      .order('relevance_score', { ascending: false })
      .order('deadline', { ascending: true, nullsFirst: false })
      .limit(6);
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
      .select('*')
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