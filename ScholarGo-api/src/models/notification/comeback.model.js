import * as database from '~/configs/database.config.js';
import getSupabase from '~/configs/supabase.js';
import { FOR_YOU_CANDIDATE_COLUMNS } from '~/constants/forYou.js';
import { COMEBACK_AFTER_DAYS, COMEBACK_GAP_DAYS, MATCH_LEVEL } from '~/constants/notificationMatching.js';
import { NOTIFICATION_TYPE } from '~/constants/notification.js';
import { fetchAllPages } from '~/utils/fetchAllPages.js';
import { onlyOpen, orderByRelevance } from '~/utils/scholarship/scholarshipFilter.js';

/** Truy vấn của mail mời quay lại (mức 3). */
class ComebackModel {
  /**
   * Người cần mời quay lại: lần dùng web gần nhất đã quá COMEBACK_AFTER_DAYS ngày (tính cả phiên đã đăng xuất) VÀ chưa
   * nhận mức 3 nào trong đợt nghỉ này lẫn trong COMEBACK_GAP_DAYS ngày qua. Vừa nghỉ gần nhất đứng trước.
   */
  async findInactiveUserIds(now, limit) {
    const { rows } = await database.query(
      `SELECT u.id
       FROM users u
       JOIN (SELECT user_id, max(last_used_at) AS last_seen FROM user_sessions GROUP BY user_id) s ON s.user_id = u.id
       WHERE u.is_active
         AND s.last_seen <= $1::timestamptz - make_interval(days => $2)
         AND NOT EXISTS (
           SELECT 1 FROM notifications n
           WHERE n.user_id = u.id AND n.type = $3 AND n.match_level = $4
             AND (n.created_at > s.last_seen OR n.created_at > $1::timestamptz - make_interval(days => $5)))
       ORDER BY s.last_seen DESC
       LIMIT $6`,
      [now.toISOString(), COMEBACK_AFTER_DAYS, NOTIFICATION_TYPE.NEW_MATCH, MATCH_LEVEL.INTEREST, COMEBACK_GAP_DAYS, limit]
    );
    return rows.map(row => row.id);
  }

  /** Mọi học bổng đang mở, đủ cột so thói quen và hồ sơ (comebackMatch.service). */
  async findOpenScholarships() {
    return fetchAllPages(() => {
      const query = getSupabase().from('scholarships').select(FOR_YOU_CANDIDATE_COLUMNS);
      return orderByRelevance(onlyOpen(query)).order('id', { ascending: true });
    });
  }
}

export default new ComebackModel();
