import getSupabase from '~/configs/supabase.js';
import {
  MATCH_LEVEL, PROFILE_MATCH_PROFILE_COLUMNS, PROFILE_MATCH_SCHOLARSHIP_COLUMNS,
} from '~/constants/notificationMatching.js';
import { NOTIFICATION_TYPE } from '~/constants/notification.js';
import { fetchAllPages } from '~/utils/fetchAllPages.js';
import { applyScholarshipFilters, onlyOpen, orderByRelevance } from '~/utils/scholarship/scholarshipFilter.js';

/** Truy vấn để tìm học bổng cần báo (lượt Chủ nhật và mô phỏng), không thuộc riêng người dùng nào. */
class MatchModel {
  /**
   * Mọi học bổng đang bật chưa xét, hợp nhất đứng đầu: điểm cao trước, rồi hạn gần trước (như trang chủ).
   * Thứ tự là một phần của hợp đồng: hết trần tuần thì học bổng đứng sau bị cắt. id cuối cùng để đọc từng trang không lặp dòng.
   */
  async findUnchecked() {
    return fetchAllPages(() => {
      const query = getSupabase()
        .from('scholarships')
        .select('id, created_at')
        .eq('is_active', true)
        .is('alerts_checked_at', null);
      return orderByRelevance(query).order('id', { ascending: true });
    });
  }

  async markChecked(ids, checkedAt) {
    const { error } = await getSupabase()
      .from('scholarships')
      .update({ alerts_checked_at: checkedAt })
      .in('id', ids);
    if (error) throw error;
  }

  /** Học bổng đang mở, thứ tự như trang chủ (mô phỏng coi chúng là "vừa thêm"). */
  async findOpen(limit) {
    const query = getSupabase().from('scholarships').select('id, created_at, deadline');
    const { data, error } = await orderByRelevance(onlyOpen(query)).limit(limit);
    if (error) throw error;
    return data;
  }

  /** Học bổng theo id, đủ cột để viết mail thử (mô phỏng). */
  async findMailScholarships(ids) {
    const { data, error } = await getSupabase()
      .from('scholarships')
      .select('id, slug, title, provider, deadline')
      .in('id', ids);
    if (error) throw error;
    return data;
  }

  /** Mức 1: trong các id cho trước, id nào khớp bộ lọc theo đúng luật trang chủ. */
  async findMatchingIds(filters, ids) {
    const base = getSupabase()
      .from('scholarships')
      .select('id')
      .in('id', ids);
    const open = onlyOpen(base);
    const { data, error, status } = await applyScholarshipFilters(open, filters);
    if (error) throw Object.assign(error, { httpStatus: status });
    return data.map(row => row.id);
  }

  /** Mức 2: hồ sơ của những người cho trước, chỉ ai đồng ý gửi hồ sơ sang AI. */
  async findConsentedProfiles(userIds) {
    const { data, error } = await getSupabase()
      .from('profiles')
      .select(`${PROFILE_MATCH_PROFILE_COLUMNS}, last_matched_at`)
      .in('user_id', userIds)
      .eq('ai_consent', true);
    if (error) throw error;
    return data;
  }

  /** Mức 2: học bổng (theo id) còn mở, đủ cột xét điều kiện và dựng text gửi AI. */
  async findScholarships(ids) {
    const query = getSupabase()
      .from('scholarships')
      .select(PROFILE_MATCH_SCHOLARSHIP_COLUMNS)
      .in('id', ids);
    const { data, error } = await onlyOpen(query);
    if (error) throw error;
    return data;
  }

  /** Mức 2: ghi mốc đã xét để lượt sau tới lượt hồ sơ khác. */
  async touchMatched(userIds, matchedAt) {
    const { error } = await getSupabase()
      .from('profiles')
      .update({ last_matched_at: matchedAt })
      .in('user_id', userIds);
    if (error) throw error;
  }

  /** Cặp người + học bổng đã từng báo, không giới hạn thời gian (mỗi học bổng chỉ báo một lần cho mỗi người). */
  async findNotifiedPairs(scholarshipIds) {
    return fetchAllPages(() => getSupabase()
      .from('notifications')
      .select('user_id, scholarship_id')
      .eq('type', NOTIFICATION_TYPE.NEW_MATCH)
      .in('scholarship_id', scholarshipIds)
      .order('id', { ascending: true }));
  }

  /** Mỗi dòng là một lượt báo mức 1 / 2 đã dùng từ mốc `since` (trần tuần). Mức 3 có giới hạn riêng nên không tính. */
  async findUsedSince(since) {
    return fetchAllPages(() => getSupabase()
      .from('notifications')
      .select('user_id, match_level')
      .eq('type', NOTIFICATION_TYPE.NEW_MATCH)
      .in('match_level', [MATCH_LEVEL.FILTER, MATCH_LEVEL.PROFILE])
      .gte('created_at', since)
      .order('id', { ascending: true }));
  }
}

export default new MatchModel();
