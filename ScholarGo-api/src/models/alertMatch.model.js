import getSupabase from '~/configs/supabase.js';
import { SUPABASE_MAX_ROWS } from '~/constants/supabase.js';
import { NOTIFICATION_TYPE } from '~/constants/notification.js';
import { MATCH_LEVEL } from '~/constants/profileMatch.js';
import { fetchAllPages } from '~/utils/fetchAllPages.js';
import { applyScholarshipFilters, onlyOpen } from '~/utils/scholarshipFilter.js';

/** Truy vấn của job so khớp học bổng mới với theo dõi (không thuộc riêng người dùng nào). */
class AlertMatchModel {
  /**
   * Học bổng đang bật chưa xét, hợp nhất đứng đầu: điểm cao trước, rồi hạn gần trước (như trang chủ).
   * Thứ tự là một phần của hợp đồng: service phát lượt trong tuần theo đúng thứ tự này.
   */
  async findUncheckedByRank() {
    const { data, error } = await getSupabase()
      .from('scholarships')
      .select('id, created_at')
      .eq('is_active', true)
      .is('alerts_checked_at', null)
      .order('relevance_score', { ascending: false })
      .order('deadline', { ascending: true, nullsFirst: false })
      .limit(SUPABASE_MAX_ROWS);
    if (error) throw error;
    return data;
  }

  /** Trong các id cho trước, id nào khớp bộ lọc theo đúng luật trang chủ. */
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

  /** Cặp người + học bổng đã từng báo, không giới hạn thời gian (mỗi học bổng chỉ báo một lần cho mỗi người). */
  async findNotifiedPairs(scholarshipIds) {
    return fetchAllPages(() => getSupabase()
      .from('notifications')
      .select('user_id, scholarship_id')
      .eq('type', NOTIFICATION_TYPE.NEW_MATCH)
      .in('scholarship_id', scholarshipIds)
      .order('id', { ascending: true }));
  }

  /** Mỗi dòng là một lượt báo mức 1 đã dùng từ mốc `since` (mức 2 đếm riêng ở profileMatch.model). */
  async findUsedQuotaSince(since) {
    return fetchAllPages(() => getSupabase()
      .from('notifications')
      .select('user_id, alert_filters')
      .eq('type', NOTIFICATION_TYPE.NEW_MATCH)
      .eq('match_level', MATCH_LEVEL.FILTER)
      .gte('created_at', since)
      .order('created_at', { ascending: true })
      .order('id', { ascending: true }));
  }

  async markChecked(ids, checkedAt) {
    const { error } = await getSupabase()
      .from('scholarships')
      .update({ alerts_checked_at: checkedAt })
      .in('id', ids);
    if (error) throw error;
  }
}

export default new AlertMatchModel();
