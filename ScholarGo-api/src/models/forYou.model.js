import getSupabase from '~/configs/supabase.js';
import {
  FOR_YOU_CANDIDATE_COLUMNS, FOR_YOU_SIGNAL_COLUMNS, FOR_YOU_PROFILE_COLUMNS, FOR_YOU_SEARCH_COLUMNS,
} from '~/constants/forYou.js';
import { applyScholarshipFilters, onlyOpen, orderByRelevance } from '~/utils/scholarshipFilter.js';

// Hành động kèm cột học bổng (select lồng, không N+1)
const VIEW_SIGNAL_SELECT = `viewed_on, scholarships(${FOR_YOU_SIGNAL_COLUMNS})`;
const ACTION_SIGNAL_SELECT = `created_at, scholarships(${FOR_YOU_SIGNAL_COLUMNS})`;
const DISMISS_SIGNAL_SELECT = `dismissed_at, scholarships(${FOR_YOU_SIGNAL_COLUMNS})`;
// Số dòng mỗi bảng khi tìm người có hành vi gần đây (job mức 3): đủ để lấy vài trăm người khác nhau
const ACTIVE_USER_SCAN = 1000;

class ForYouModel {
  /** Hồ sơ để xét điều kiện + mục tiêu + CV. Chưa có hồ sơ → null. */
  async findProfile(userId) {
    const { data, error } = await getSupabase()
      .from('profiles')
      .select(FOR_YOU_PROFILE_COLUMNS)
      .eq('user_id', userId)
      .maybeSingle();
    if (error) throw error;

    return data;
  }

  /** Lượt mở trang chi tiết từ ngày `sinceDay` ('YYYY-MM-DD', giờ VN). */
  async findViewsSince(userId, sinceDay) {
    const { data, error } = await getSupabase()
      .from('scholarship_views')
      .select(VIEW_SIGNAL_SELECT)
      .eq('user_id', userId)
      .gte('viewed_on', sinceDay);
    if (error) throw error;

    return data || [];
  }

  /** Lượt tìm (nước / bậc / mức tài trợ đã nhận ra) từ ngày `sinceDay` ('YYYY-MM-DD', giờ VN). */
  async findSearchesSince(userId, sinceDay) {
    const { data, error } = await getSupabase()
      .from('scholarship_searches')
      .select(FOR_YOU_SEARCH_COLUMNS)
      .eq('user_id', userId)
      .gte('searched_on', sinceDay);
    if (error) throw error;

    return data || [];
  }

  /** Học bổng đã lưu từ mốc `sinceIso`. */
  async findSavedSince(userId, sinceIso) {
    return this.#findActionsSince('saved_scholarships', userId, sinceIso);
  }

  /** Đơn ứng tuyển tạo từ mốc `sinceIso`. */
  async findApplicationsSince(userId, sinceIso) {
    return this.#findActionsSince('applications', userId, sinceIso);
  }

  /** Học bổng còn mở theo id, đủ cột chấm điểm (thông báo mức 3 chấm học bổng mới). */
  async findCandidatesByIds(ids) {
    if (ids.length === 0) return [];

    const query = getSupabase().from('scholarships').select(FOR_YOU_CANDIDATE_COLUMNS).in('id', ids);
    const { data, error } = await onlyOpen(query);
    if (error) throw error;

    return data || [];
  }

  /** Thông báo người dùng bấm "Không quan tâm" từ mốc `sinceIso` (tín hiệu âm). */
  async findDismissedSince(userId, sinceIso) {
    const { data, error } = await getSupabase()
      .from('notifications')
      .select(DISMISS_SIGNAL_SELECT)
      .eq('user_id', userId)
      .gte('dismissed_at', sinceIso);
    if (error) throw error;

    return data || [];
  }

  /** Người có lượt xem / lưu gần đây, mới nhất trước (job mức 3 chỉ xét người có hành vi). */
  async findRecentlyActiveUserIds(sinceDay, sinceIso) {
    const [views, saved] = await Promise.all([
      getSupabase().from('scholarship_views').select('user_id').gte('viewed_on', sinceDay)
        .order('viewed_on', { ascending: false }).limit(ACTIVE_USER_SCAN),
      getSupabase().from('saved_scholarships').select('user_id').gte('created_at', sinceIso)
        .order('created_at', { ascending: false }).limit(ACTIVE_USER_SCAN),
    ]);
    if (views.error) throw views.error;
    if (saved.error) throw saved.error;

    return [...(views.data || []), ...(saved.data || [])].map(row => row.user_id);
  }

  /** Mọi học bổng người dùng đã lưu hoặc đã tạo đơn (không giới hạn thời gian): không đưa lên đầu nữa. */
  async findTakenScholarshipIds(userId) {
    const [saved, applied] = await Promise.all([
      this.#findScholarshipIds('saved_scholarships', userId),
      this.#findScholarshipIds('applications', userId),
    ]);

    return [...saved, ...applied];
  }

  /** Ứng viên: học bổng đang mở khớp bộ lọc, điểm liên quan cao trước, tối đa `limit` dòng. */
  async findCandidates(filters, limit) {
    let query = getSupabase().from('scholarships').select(FOR_YOU_CANDIDATE_COLUMNS);
    query = onlyOpen(query);
    query = applyScholarshipFilters(query, filters);
    query = orderByRelevance(query);

    const { data, error } = await query.limit(limit);
    if (error) throw error;

    return data || [];
  }

  async #findActionsSince(table, userId, sinceIso) {
    const { data, error } = await getSupabase()
      .from(table)
      .select(ACTION_SIGNAL_SELECT)
      .eq('user_id', userId)
      .gte('created_at', sinceIso);
    if (error) throw error;

    return data || [];
  }

  async #findScholarshipIds(table, userId) {
    const { data, error } = await getSupabase()
      .from(table)
      .select('scholarship_id')
      .eq('user_id', userId);
    if (error) throw error;

    return (data || []).map(row => row.scholarship_id);
  }
}

export default new ForYouModel();
