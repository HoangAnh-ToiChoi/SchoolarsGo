import getSupabase from '~/configs/supabase.js';
import { NOTIFICATION_TYPE, NOTIFICATION_UNIQUE_KEY } from '~/constants/notification.js';
import { fetchAllPages } from '~/utils/fetchAllPages.js';

const NOTIFICATION_COLUMNS =
  'id, type, milestone, deadline_day, application_id, read_at, created_at, scholarships(id, slug, title, provider, deadline, is_active), scholarship_alerts(id, filters)';

class NotificationModel {
  /**
   * Học bổng đã lưu có hạn nộp trong [fromDate, toDate), học bổng còn bật.
   * userId = null: lấy cho mọi người dùng (job hằng ngày), đọc hết các trang vì PostgREST cắt ở 1000 dòng.
   */
  async findSavedDueBetween(fromDate, toDate, userId = null) {
    const columns = 'id, user_id, scholarship_id, scholarships!inner(deadline)';
    const rows = await fetchAllPages(() => this.#dueQuery('saved_scholarships', columns, { fromDate, toDate, userId }));
    return rows.map(row => ({
      user_id: row.user_id,
      scholarship_id: row.scholarship_id,
      deadline: row.scholarships.deadline,
    }));
  }

  /** Đơn ở MỌI trạng thái có hạn nộp trong [fromDate, toDate): đơn đã nộp là lý do để thôi nhắc. */
  async findApplicationsDueBetween(fromDate, toDate, userId = null) {
    const columns = 'id, user_id, scholarship_id, status, scholarships!inner(deadline)';
    const rows = await fetchAllPages(() => this.#dueQuery('applications', columns, { fromDate, toDate, userId }));
    return rows.map(row => ({
      user_id: row.user_id,
      scholarship_id: row.scholarship_id,
      application_id: row.id,
      status: row.status,
      deadline: row.scholarships.deadline,
    }));
  }

  // Thứ tự theo id cố định để đọc từng trang không sót, không lặp dòng
  #dueQuery(table, columns, { fromDate, toDate, userId }) {
    let query = getSupabase()
      .from(table)
      .select(columns)
      .gte('scholarships.deadline', fromDate)
      .lt('scholarships.deadline', toDate)
      .eq('scholarships.is_active', true); // admin tắt học bổng thì thôi nhắc
    if (userId) query = query.eq('user_id', userId);
    return query.order('id', { ascending: true });
  }

  /** Thêm thông báo; bản ghi đã có (cùng người, loại, học bổng, mốc, ngày hạn) thì bỏ qua. */
  async insertIgnoreDuplicates(rows) {
    if (rows.length === 0) return;
    const { error } = await getSupabase()
      .from('notifications')
      .upsert(rows, { onConflict: NOTIFICATION_UNIQUE_KEY, ignoreDuplicates: true });
    if (error) throw error;
  }

  /** Tên kênh realtime ngẫu nhiên của người dùng (migration 010). */
  async findRealtimeTopic(userId) {
    const { data, error } = await getSupabase()
      .from('users')
      .select('realtime_topic')
      .eq('id', userId)
      .maybeSingle();
    if (error) throw error;
    return data?.realtime_topic ?? null;
  }

  /** Thông báo mới nhất của một loại; `since` (nếu có) bỏ thông báo cũ hơn mốc này. */
  async findByUserAndType(userId, type, { limit, since = null }) {
    let q = getSupabase()
      .from('notifications')
      .select(NOTIFICATION_COLUMNS)
      .eq('user_id', userId)
      .eq('type', type);
    if (since) q = q.gte('created_at', since);

    const { data, error } = await q.order('created_at', { ascending: false }).limit(limit);
    if (error) throw error;
    return data || [];
  }

  /** Nhắc hạn của người dùng có ngày hạn trong [fromDay, toDay): nhắc của hạn đã qua không chiếm chỗ. */
  async findDeadlineByUser(userId, { fromDay, toDay, limit }) {
    const { data, error } = await getSupabase()
      .from('notifications')
      .select(NOTIFICATION_COLUMNS)
      .eq('user_id', userId)
      .eq('type', NOTIFICATION_TYPE.DEADLINE)
      .gte('deadline_day', fromDay)
      .lt('deadline_day', toDay)
      .order('created_at', { ascending: false })
      .limit(limit);
    if (error) throw error;
    return data;
  }

  /** Đánh dấu đã đọc một thông báo của chính người dùng. Trả về false nếu không có thông báo đó. */
  async markRead(userId, notificationId) {
    const { data, error } = await getSupabase()
      .from('notifications')
      .update({ read_at: new Date().toISOString() })
      .eq('id', notificationId)
      .eq('user_id', userId)
      .select('id, read_at');
    if (error) throw error;
    return (data || []).length > 0;
  }

  /** Đánh dấu tất cả thông báo chưa đọc. Trả về số thông báo vừa đánh dấu. */
  async markAllRead(userId) {
    const { data, error } = await getSupabase()
      .from('notifications')
      .update({ read_at: new Date().toISOString() })
      .eq('user_id', userId)
      .is('read_at', null)
      .select('id');
    if (error) throw error;
    return (data || []).length;
  }
}

export default new NotificationModel();
