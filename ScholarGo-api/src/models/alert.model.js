import getSupabase from '~/configs/supabase.js';
import { fetchAllPages } from '~/utils/fetchAllPages.js';

const ALERT_COLUMNS = 'id, filters, enabled, created_at';

class AlertModel {
  async findAllByUser(userId) {
    const { data, error } = await getSupabase()
      .from('scholarship_alerts')
      .select(ALERT_COLUMNS)
      .eq('user_id', userId)
      .order('created_at', { ascending: true });
    if (error) throw error;
    return data;
  }

  /** Giới hạn theo dõi người dùng đã chọn; chưa có hồ sơ thì null (service dùng mặc định). */
  async findLimit(userId) {
    const { data, error } = await getSupabase().from('profiles').select('alert_limit').eq('user_id', userId).maybeSingle();
    if (error) throw error;
    return data?.alert_limit ?? null;
  }

  async saveLimit(userId, limit) {
    const { error } = await getSupabase().from('profiles').upsert({ user_id: userId, alert_limit: limit }, { onConflict: 'user_id' });
    if (error) throw error;
  }

  async deleteManyByUser(ids, userId) {
    const { error } = await getSupabase().from('scholarship_alerts').delete().in('id', ids).eq('user_id', userId);
    if (error) throw error;
  }

  async findByIdAndUser(id, userId) {
    const { data, error } = await getSupabase()
      .from('scholarship_alerts')
      .select(ALERT_COLUMNS)
      .eq('id', id)
      .eq('user_id', userId)
      .maybeSingle();
    if (error) throw error;
    return data;
  }

  /** Trả về null nếu DB từ chối: đã theo dõi đúng bộ lọc này, hoặc đã đủ 5 (trigger ở migration 017). */
  async create(userId, filters) {
    const { data, error } = await getSupabase()
      .from('scholarship_alerts')
      .upsert({ user_id: userId, filters }, { onConflict: 'user_id,filters', ignoreDuplicates: true })
      .select(ALERT_COLUMNS)
      .maybeSingle();
    if (error) throw error;
    return data;
  }

  async update(id, userId, changes) {
    const { data, error } = await getSupabase()
      .from('scholarship_alerts')
      .update(changes)
      .eq('id', id)
      .eq('user_id', userId)
      .select(ALERT_COLUMNS)
      .maybeSingle();
    if (error) throw error;
    return data;
  }

  async deleteByIdAndUser(id, userId) {
    const { error, count } = await getSupabase()
      .from('scholarship_alerts')
      .delete({ count: 'exact' })
      .eq('id', id)
      .eq('user_id', userId);
    if (error) throw error;
    return count;
  }

  /** Mọi theo dõi đang bật của tài khoản còn hoạt động, tạo sớm đứng trước (job so khớp). */
  /** Theo dõi đang bật của người còn hoạt động; userId (mô phỏng) thì chỉ của người đó. */
  async findEnabled(userId = null) {
    return fetchAllPages(() => {
      let query = getSupabase()
        .from('scholarship_alerts')
        .select('id, user_id, filters, enabled_at, users!inner(is_active)')
        .eq('enabled', true)
        .eq('users.is_active', true);
      if (userId) query = query.eq('user_id', userId);
      return query.order('created_at', { ascending: true }).order('id', { ascending: true });
    });
  }
}

export default new AlertModel();
