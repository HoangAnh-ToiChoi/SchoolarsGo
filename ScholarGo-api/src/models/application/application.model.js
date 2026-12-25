import getSupabase from '~/configs/supabase.js';
import { onlyOpen } from '~/utils/scholarship/scholarshipFilter.js';

const DEFAULT_CHECKLIST = [
  { item: 'CV', done: false },
  { item: 'SOP', done: false },
  { item: 'Bảng điểm', done: false },
  { item: 'Thư giới thiệu', done: false },
  { item: 'IELTS Certificate', done: false },
  { item: 'Hộ chiếu', done: false },
];

const SCHOLARSHIP_SELECT = 'scholarships(id, slug, title, provider, country, deadline, amount, image_url)';
const APPLICATION_COLUMNS = 'id, user_id, scholarship_id, status, applied_at, notes, checklist, documents_used, result, created_at, updated_at';
const LIST_COLUMNS = 'id, status, applied_at, notes, checklist, documents_used, result, created_at, updated_at';

class ApplicationModel {
  // Trải cột học bổng ra cùng cấp với đơn: service đọc scholarship_title, country…
  #withScholarship(row) {
    const { scholarships: scholarship } = row;
    return {
      ...row,
      scholarship_id: scholarship?.id,
      scholarship_slug: scholarship?.slug,
      scholarship_title: scholarship?.title,
      country: scholarship?.country,
      deadline: scholarship?.deadline,
      amount: scholarship?.amount,
      image_url: scholarship?.image_url,
    };
  }

  async findAllByUser(userId, { page = 1, limit = 20, status = null } = {}) {
    const offset = (page - 1) * limit;
    let q = getSupabase()
      .from('applications')
      .select(`${LIST_COLUMNS}, ${SCHOLARSHIP_SELECT}`, { count: 'exact' })
      .eq('user_id', userId)
      .order('created_at', { ascending: false })
      .range(offset, offset + limit - 1);

    if (status) q = q.eq('status', status);

    const { data, count, error } = await q;
    if (error) throw error;

    const rows = (data || []).map(row => this.#withScholarship(row));

    return { rows, total: count || 0 };
  }

  async create(userId, { scholarshipId, checklist, notes }) {
    const { data, error } = await getSupabase()
      .from('applications')
      .insert({ user_id: userId, scholarship_id: scholarshipId, checklist: checklist || DEFAULT_CHECKLIST, notes: notes || null, status: 'draft' })
      .select(APPLICATION_COLUMNS).single();
    if (error) {
      if (error.code === '23505') {
        const err = new Error('APPLICATION_ALREADY_EXISTS');
        err.isOperational = true;
        throw err;
      }
      throw error;
    }
    return data;
  }

  async findByIdAndUser(applicationId, userId) {
    const { data, error } = await getSupabase()
      .from('applications')
      .select(`${APPLICATION_COLUMNS}, ${SCHOLARSHIP_SELECT}`)
      .eq('id', applicationId).eq('user_id', userId).maybeSingle();
    if (error) throw error;
    return data ? this.#withScholarship(data) : null;
  }

  async updateByIdAndUser(applicationId, userId, updates) {
    const allowed = ['status', 'notes', 'checklist', 'documents_used', 'result', 'applied_at'];
    const payload = Object.fromEntries(allowed.filter(k => updates[k] !== undefined).map(k => [k, updates[k]]));
    if (Object.keys(payload).length === 0) return this.findByIdAndUser(applicationId, userId);

    payload.updated_at = new Date().toISOString();
    const { data, error } = await getSupabase().from('applications').update(payload).eq('id', applicationId).eq('user_id', userId).select(APPLICATION_COLUMNS).single();
    if (error) throw error;

    return data;
  }

  async deleteByIdAndUser(applicationId, userId) {
    const { error, count } = await getSupabase().from('applications').delete({ count: 'exact' }).eq('id', applicationId).eq('user_id', userId);
    if (error) throw error;
    return count;
  }

  /** Học bổng còn mở nhận đơn: có, chưa bị tắt và chưa quá ngày hạn giờ VN (cùng luật trang chủ). */
  async isScholarshipOpen(scholarshipId) {
    const query = getSupabase().from('scholarships').select('id').eq('id', scholarshipId);
    const { data, error } = await onlyOpen(query).maybeSingle();
    if (error) throw error;
    return !!data;
  }

  /** Số tài liệu trong `documentIds` thuộc về người dùng (kiểm documents_used / checklist không trỏ sang tài liệu người khác). */
  async countOwnedDocuments(userId, documentIds) {
    const { count, error } = await getSupabase()
      .from('documents')
      .select('id', { count: 'exact', head: true })
      .eq('user_id', userId)
      .in('id', documentIds);
    if (error) throw error;
    return count || 0;
  }
}

export default new ApplicationModel();