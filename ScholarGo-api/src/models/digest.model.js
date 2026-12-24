import getSupabase from '~/configs/supabase.js';
import { NOTIFICATION_TYPE } from '~/constants/notification.js';
import { fetchAllPages } from '~/utils/fetchAllPages.js';

// Dòng thông báo kèm lý do (mail ghi vì sao) + học bổng + người nhận
const DIGEST_COLUMNS =
  'id, user_id, type, match_level, match_reasons, alert_filters, users(email, full_name), ' +
  'scholarships(id, slug, title, provider, deadline, is_active)';

/** Truy vấn của job email tóm tắt hằng tuần (không thuộc riêng người dùng nào). */
class DigestModel {
  /** Thông báo học bổng mới chưa đưa vào email từ mốc `since`, kèm học bổng và địa chỉ người nhận. */
  async findPending(since) {
    return fetchAllPages(() => getSupabase()
      .from('notifications')
      .select(DIGEST_COLUMNS)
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
      .select(DIGEST_COLUMNS)
      .eq('type', NOTIFICATION_TYPE.NEW_MATCH)
      .eq('user_id', userId)
      .gte('created_at', since)
      .order('created_at', { ascending: true });
    if (error) throw error;

    return data || [];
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
