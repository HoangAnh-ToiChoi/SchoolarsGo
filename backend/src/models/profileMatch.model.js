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
   * Hồ sơ đã bật "Gợi ý học bổng mới theo hồ sơ" VÀ đồng ý gửi hồ sơ sang AI. Lâu chưa xét trước (chưa xét lần nào
   * đứng đầu): xoay vòng, không ai chiếm được chỗ bằng cách cập nhật hồ sơ liên tục.
   */
  async findOptedInProfiles(limit) {
    const { data, error } = await getSupabase()
      .from('profiles')
      .select(PROFILE_MATCH_PROFILE_COLUMNS)
      .eq('match_alerts', true)
      .eq('ai_consent', true)
      .order('last_matched_at', { ascending: true, nullsFirst: true })
      .order('user_id', { ascending: true })
      .limit(limit);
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

  /** Mỗi dòng là một lượt báo mức 2 đã dùng từ mốc `since`. */
  async findUsedSince(since) {
    return fetchAllPages(() => getSupabase()
      .from('notifications')
      .select('user_id')
      .eq('type', NOTIFICATION_TYPE.NEW_MATCH)
      .eq('match_level', MATCH_LEVEL.PROFILE)
      .gte('created_at', since)
      .order('created_at', { ascending: true })
      .order('id', { ascending: true }));
  }
}

export default new ProfileMatchModel();
