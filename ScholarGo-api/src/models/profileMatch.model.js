import getSupabase from '~/configs/supabase.js';
import { NOTIFICATION_TYPE } from '~/constants/notification.js';
import {
  MATCH_LEVEL, PROFILE_MATCH_PROFILE_COLUMNS, PROFILE_MATCH_SCHOLARSHIP_COLUMNS,
} from '~/constants/profileMatch.js';
import { fetchAllPages } from '~/utils/fetchAllPages.js';
import { onlyOpen } from '~/utils/scholarshipFilter.js';

/** Truy vấn của job thông báo mức 2 (không thuộc riêng người dùng nào). */
class ProfileMatchModel {
  /**
   * Hồ sơ của những người cho trước (đã bật kênh hợp hồ sơ) VÀ đồng ý gửi hồ sơ sang AI. Service xếp lâu chưa xét
   * trước (xoay vòng, không ai chiếm chỗ bằng cách cập nhật hồ sơ liên tục).
   */
  async findOptedInProfiles(userIds) {
    if (userIds.length === 0) return [];

    const { data, error } = await getSupabase()
      .from('profiles')
      .select(`${PROFILE_MATCH_PROFILE_COLUMNS}, last_matched_at`)
      .in('user_id', userIds)
      .eq('ai_consent', true);
    if (error) throw error;

    return data || [];
  }

  /** Học bổng mới (theo id) còn mở, đủ cột xét điều kiện và dựng text gửi AI. */
  async findScholarships(ids) {
    if (ids.length === 0) return [];

    const query = getSupabase()
      .from('scholarships')
      .select(PROFILE_MATCH_SCHOLARSHIP_COLUMNS)
      .in('id', ids);
    const { data, error } = await onlyOpen(query);
    if (error) throw error;

    return data || [];
  }

  /** Ghi mốc đã xét để lượt sau tới lượt hồ sơ khác. */
  async touchMatched(userIds, matchedAt) {
    if (userIds.length === 0) return;

    const { error } = await getSupabase()
      .from('profiles')
      .update({ last_matched_at: matchedAt })
      .in('user_id', userIds);
    if (error) throw error;
  }

  /** Mỗi dòng là một lượt báo của mức `level` (mặc định mức 2) đã dùng từ mốc `since`. */
  async findUsedSince(since, level = MATCH_LEVEL.PROFILE) {
    return fetchAllPages(() => getSupabase()
      .from('notifications')
      .select('user_id')
      .eq('type', NOTIFICATION_TYPE.NEW_MATCH)
      .eq('match_level', level)
      .gte('created_at', since)
      .order('created_at', { ascending: true })
      .order('id', { ascending: true }));
  }
}

export default new ProfileMatchModel();
