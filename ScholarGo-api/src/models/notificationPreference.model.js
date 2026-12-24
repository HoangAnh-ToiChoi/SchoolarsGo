import getSupabase from '~/configs/supabase.js';
import { PREFERENCE_COLUMNS } from '~/constants/notificationPreference.js';

/** Kênh thông báo của người dùng (bảng notification_preferences). Không có dòng = dùng mặc định ở service. */
class NotificationPreferenceModel {
  async findByUser(userId) {
    const { data, error } = await getSupabase()
      .from('notification_preferences')
      .select(PREFERENCE_COLUMNS)
      .eq('user_id', userId)
      .maybeSingle();
    if (error) throw error;
    return data;
  }

  /** Nhiều người một lần (service chia lô id cho URL không quá dài). */
  async findByUsers(userIds) {
    if (userIds.length === 0) return [];

    const { data, error } = await getSupabase()
      .from('notification_preferences')
      .select(PREFERENCE_COLUMNS)
      .in('user_id', userIds);
    if (error) throw error;
    return data || [];
  }

  /** Người đã bật một loại (cột `kind` khác 'off'). Dùng cho loại mặc định tắt (hợp hồ sơ). */
  async findUserIdsEnabled(kind, offValue) {
    const { data, error } = await getSupabase()
      .from('notification_preferences')
      .select('user_id')
      .neq(kind, offValue);
    if (error) throw error;
    return (data || []).map(row => row.user_id);
  }

  async upsert(userId, values) {
    const row = { user_id: userId, ...values, updated_at: new Date().toISOString() };
    const { data, error } = await getSupabase()
      .from('notification_preferences')
      .upsert(row, { onConflict: 'user_id' })
      .select(PREFERENCE_COLUMNS)
      .single();
    if (error) throw error;
    return data;
  }

  /** Ai đồng ý cho AI đọc hồ sơ (profiles.ai_consent). Không có hồ sơ = chưa đồng ý. */
  async findAiConsent(userId) {
    const { data, error } = await getSupabase().from('profiles').select('ai_consent').eq('user_id', userId).maybeSingle();
    if (error) throw error;
    return Boolean(data?.ai_consent);
  }
}

export default new NotificationPreferenceModel();
