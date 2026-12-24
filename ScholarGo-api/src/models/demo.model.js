import getSupabase from '~/configs/supabase.js';
import { NOTIFICATION_TYPE } from '~/constants/notification.js';

const SCHOLARSHIP_COLUMNS = 'id, slug, title, provider, deadline';

/** Truy vấn của bản demo "Chạy ngay" ở trang admin: chỉ đọc học bổng, chỉ ghi cho đúng một người. */
class DemoModel {
  async findRecipient(userId) {
    const { data, error } = await getSupabase().from('users').select('email, full_name').eq('id', userId).maybeSingle();
    if (error) throw error;
    return data;
  }

  /** Học bổng đang bật có hạn trong [fromDay, toDay]; không có toDay thì mọi học bổng còn hạn (kể cả không ghi hạn). */
  async findOpenScholarships({ fromDay, toDay = null, limit }) {
    let query = getSupabase().from('scholarships').select(SCHOLARSHIP_COLUMNS).eq('is_active', true);
    if (toDay) query = query.gte('deadline', fromDay).lte('deadline', toDay);
    else query = query.or(`deadline.is.null,deadline.gte.${fromDay}`);

    const { data, error } = await query.order('created_at', { ascending: false }).limit(limit);
    if (error) throw error;
    return data || [];
  }

  /** Học bổng đã từng báo "học bổng mới" cho người này (khóa chống trùng chặn báo lại). */
  async findMatchedScholarshipIds(userId) {
    const { data, error } = await getSupabase()
      .from('notifications')
      .select('scholarship_id')
      .eq('user_id', userId)
      .eq('type', NOTIFICATION_TYPE.NEW_MATCH);
    if (error) throw error;
    return new Set((data || []).map(row => row.scholarship_id));
  }

  /** Lưu học bổng cho người này (nhắc hạn chỉ hiện khi học bổng đã lưu). Đã lưu rồi thì bỏ qua. */
  async saveScholarship(userId, scholarshipId) {
    const { error } = await getSupabase()
      .from('saved_scholarships')
      .upsert({ user_id: userId, scholarship_id: scholarshipId }, { onConflict: 'user_id,scholarship_id', ignoreDuplicates: true });
    if (error) throw error;
  }
}

export default new DemoModel();
