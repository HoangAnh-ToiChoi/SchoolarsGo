import getSupabase from '~/configs/supabase.js';
import { NOTIFICATION_TYPE, NOTIFICATION_UNIQUE_KEY } from '~/constants/notification.js';
import { MATCH_LEVEL } from '~/constants/notificationMatching.js';
import { fetchAllPages } from '~/utils/fetchAllPages.js';

// user_id: deadlineReminder.service ghép nhắc hạn với học bổng đang lưu theo cặp người + học bổng, thiếu là chuông rỗng
const NOTIFICATION_COLUMNS =
  'id, user_id, type, scholarship_id, milestone, deadline_day, application_id, match_level, match_reasons, match_score, read_at, opened_at, created_at, ' +
  'scholarships(id, slug, title, provider, deadline, is_active), scholarship_alerts(id, filters)';
// Đủ để viết mail (mail.service) mà không đọc lại
const MAIL_ROW_COLUMNS =
  'id, user_id, type, scholarship_id, application_id, milestone, deadline_day, match_level, match_reasons, alert_filters, ' +
  'scholarships(id, slug, title, provider, deadline)';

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
    if (rows.length === 0) return [];
    const { data, error } = await getSupabase()
      .from('notifications')
      .upsert(rows, { onConflict: NOTIFICATION_UNIQUE_KEY, ignoreDuplicates: true })
      .select(MAIL_ROW_COLUMNS);
    if (error) throw error;
    // ignoreDuplicates: PostgREST chỉ trả dòng mới ghi, dòng trùng bị bỏ không có trong kết quả
    return data || [];
  }

  /** Nhắc hạn chưa vào mail có ngày hạn trong [fromDay, toDay). userId = null: của mọi người. */
  async findUnmailedDeadlines(fromDay, toDay, userId = null) {
    return fetchAllPages(() => {
      let query = getSupabase()
        .from('notifications')
        .select(MAIL_ROW_COLUMNS)
        .eq('type', NOTIFICATION_TYPE.DEADLINE)
        .is('mailed_at', null)
        .gte('deadline_day', fromDay)
        .lt('deadline_day', toDay);
      if (userId) query = query.eq('user_id', userId);
      return query.order('id', { ascending: true });
    });
  }

  /** Dòng mời quay lại (mức 3) ghi từ mốc `since` mà chưa vào mail: lượt trước lỗi giữa chừng, hoặc kênh "chỉ chuông". */
  async findUnmailedComebacks(since) {
    return fetchAllPages(() => getSupabase()
      .from('notifications')
      .select(MAIL_ROW_COLUMNS)
      .eq('type', NOTIFICATION_TYPE.NEW_MATCH)
      .eq('match_level', MATCH_LEVEL.INTEREST)
      .is('mailed_at', null)
      .gte('created_at', since)
      .order('id', { ascending: true }));
  }

  async markMailed(ids, mailedAt) {
    const { error } = await getSupabase().from('notifications').update({ mailed_at: mailedAt }).in('id', ids);
    if (error) throw error;
  }

  /** Nhắc hạn đã có mail ở một mốc của một người, mô phỏng bỏ qua các dòng này. */
  async findMailedDeadlines(userId, milestone) {
    const { data, error } = await getSupabase()
      .from('notifications')
      .select(MAIL_ROW_COLUMNS)
      .eq('user_id', userId)
      .eq('type', NOTIFICATION_TYPE.DEADLINE)
      .eq('milestone', milestone)
      .not('mailed_at', 'is', null);
    if (error) throw error;
    return data || [];
  }

  /** Id mọi học bổng đã gợi ý cho một người (cả ba mức): không gợi ý lại. */
  async findNotifiedScholarshipIds(userId) {
    const rows = await fetchAllPages(() => getSupabase()
      .from('notifications')
      .select('scholarship_id')
      .eq('user_id', userId)
      .eq('type', NOTIFICATION_TYPE.NEW_MATCH)
      .order('id', { ascending: true }));
    return rows.map(row => row.scholarship_id);
  }

  /** Thông báo mới nhất của một loại; `since` (nếu có) bỏ thông báo cũ hơn mốc này. */
  async findByUserAndType(userId, type, { limit, since = null }) {
    let q = getSupabase()
      .from('notifications')
      .select(NOTIFICATION_COLUMNS)
      .eq('user_id', userId)
      .eq('type', type)
      .is('dismissed_at', null); // "Không quan tâm" thì ẩn khỏi chuông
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

  /** Bấm mở một thông báo (tính hiệu quả từng mức): ghi opened_at, chưa đọc thì đánh dấu đọc luôn. */
  async markOpened(userId, notificationId, at) {
    const { data, error } = await getSupabase()
      .from('notifications')
      .update({ opened_at: at })
      .eq('id', notificationId)
      .eq('user_id', userId)
      .select('id, read_at');
    if (error) throw error;
    const row = (data || [])[0] ?? null;
    if (row && !row.read_at) await this.markRead(userId, notificationId);
    return row;
  }

  async findLevel(userId, notificationId) {
    const { data, error } = await getSupabase()
      .from('notifications')
      .select('id, match_level, type')
      .eq('id', notificationId)
      .eq('user_id', userId)
      .maybeSingle();
    if (error) throw error;
    return data;
  }

  /** "Không quan tâm": ẩn khỏi chuông và thành tín hiệu âm cho bộ chấm điểm. */
  async dismiss(userId, notificationId, at) {
    const { error } = await getSupabase()
      .from('notifications')
      .update({ dismissed_at: at, read_at: at })
      .eq('id', notificationId)
      .eq('user_id', userId);
    if (error) throw error;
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
