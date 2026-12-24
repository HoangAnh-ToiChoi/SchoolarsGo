import getSupabase from '~/configs/supabase.js';
import { NOTIFICATION_TYPE } from '~/constants/notification.js';
import { fetchAllPages } from '~/utils/fetchAllPages.js';

/** Truy vấn của job email tóm tắt hằng tuần (không thuộc riêng người dùng nào). */
class DigestModel {
  /** Thông báo học bổng mới chưa đưa vào email từ mốc `since`, kèm học bổng và địa chỉ người nhận. */
  async findPending(since) {
    return fetchAllPages(() => getSupabase()
      .from('notifications')
      .select('id, user_id, match_level, users(email, full_name), scholarships(id, slug, title, provider, deadline, is_active)')
      .eq('type', NOTIFICATION_TYPE.NEW_MATCH)
      .is('digest_sent_at', null)
      .gte('created_at', since)
      .order('created_at', { ascending: true })
      .order('id', { ascending: true }));
  }

  /** Thông báo học bổng mới của một người từ mốc `since`, kể cả đã đưa vào email (bản gửi thử của admin). */
  async findRecentForUser(userId, since) {
    const { data, error } = await getSupabase()
      .from('notifications')
      .select('id, user_id, match_level, users(email, full_name), scholarships(id, slug, title, provider, deadline, is_active)')
      .eq('type', NOTIFICATION_TYPE.NEW_MATCH)
      .eq('user_id', userId)
      .gte('created_at', since)
      .order('created_at', { ascending: true });
    if (error) throw error;

    return data || [];
  }

  /** Trong các người dùng cho trước, ai đã tắt email tóm tắt. */
  async findOptedOut(userIds) {
    if (userIds.length === 0) return [];

    const { data, error } = await getSupabase()
      .from('profiles')
      .select('user_id')
      .eq('email_digest', false)
      .in('user_id', userIds);
    if (error) throw error;

    return (data || []).map(row => row.user_id);
  }

  /** Tắt email tóm tắt của một người (link hủy trong email). Trả false nếu không có hồ sơ. */
  async disableDigest(userId) {
    const { data, error } = await getSupabase()
      .from('profiles')
      .update({ email_digest: false })
      .eq('user_id', userId)
      .select('user_id');
    if (error) throw error;
    return (data || []).length > 0;
  }

  /**
   * Giành quyền gửi: chỉ đánh dấu dòng còn NULL và trả về id đã giành được. Chạy nhiều server cùng lúc thì mỗi
   * dòng chỉ một server giành được, nên không ai nhận 2 email.
   */
  async claim(ids, claimedAt) {
    if (ids.length === 0) return [];

    const { data, error } = await getSupabase()
      .from('notifications')
      .update({ digest_sent_at: claimedAt })
      .in('id', ids)
      .is('digest_sent_at', null)
      .select('id');
    if (error) throw error;
    return (data || []).map(row => row.id);
  }

  /** Trả lại quyền gửi khi gửi lỗi: lượt sau gửi lại. Chỉ trả đúng mốc mình đã giành. */
  async release(ids, claimedAt) {
    if (ids.length === 0) return;

    const { error } = await getSupabase()
      .from('notifications')
      .update({ digest_sent_at: null })
      .in('id', ids)
      .eq('digest_sent_at', claimedAt);
    if (error) throw error;
  }
}

export default new DigestModel();
