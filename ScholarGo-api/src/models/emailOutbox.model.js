import getSupabase from '~/configs/supabase.js';
import { OUTBOX_STATUS } from '~/constants/emailOutbox.js';

/** Hàng đợi mail (bảng email_outbox). Lấy mail ra gửi qua hàm SQL claim_email_outbox (khóa dòng, SKIP LOCKED). */
class EmailOutboxModel {
  /** Xếp mail vào hàng; trùng dedupe_key thì bỏ qua. Trả các dòng mới xếp. */
  async enqueue(mails) {
    if (mails.length === 0) return [];

    const { data, error } = await getSupabase()
      .from('email_outbox')
      .upsert(mails, { onConflict: 'dedupe_key', ignoreDuplicates: true })
      .select('id, user_id, kind');
    if (error) throw error;
    return data || [];
  }

  /** Lấy tối đa `limit` mail đến hạn và chuyển sang 'sending' trong một câu lệnh. */
  async claim(limit) {
    const { data, error } = await getSupabase().rpc('claim_email_outbox', { p_limit: limit });
    if (error) throw error;
    return data || [];
  }

  /** Địa chỉ + tên người nhận của nhiều người (service chia lô id). */
  async findRecipients(userIds) {
    if (userIds.length === 0) return [];

    const { data, error } = await getSupabase().from('users').select('id, email, full_name').in('id', userIds);
    if (error) throw error;
    return data || [];
  }

  async markSent(id, sentAt) {
    const changes = { status: OUTBOX_STATUS.SENT, sent_at: sentAt, last_error: null, locked_at: null };
    const { error } = await getSupabase().from('email_outbox').update(changes).eq('id', id);
    if (error) throw error;
  }

  /** Gửi lỗi: chờ thử lại (pending + giờ thử tiếp) hoặc bỏ hẳn (failed). */
  async markFailed(id, { status, nextAttemptAt, lastError }) {
    const changes = { status, next_attempt_at: nextAttemptAt, last_error: lastError, locked_at: null };
    const { error } = await getSupabase().from('email_outbox').update(changes).eq('id', id);
    if (error) throw error;
  }
}

export default new EmailOutboxModel();
