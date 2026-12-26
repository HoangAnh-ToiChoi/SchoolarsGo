import * as database from '~/configs/database.config.js';
import getSupabase from '~/configs/supabase.js';
import { FOR_YOU_CANDIDATE_COLUMNS } from '~/constants/forYou.js';
import {
  COMEBACK_AFTER_DAYS, COMEBACK_GAP_DAYS, COMEBACK_MIN_DAYS_LEFT, COMEBACK_SECOND_AFTER_DAYS, COMEBACK_STOP_AFTER_DAYS, MATCH_LEVEL,
} from '~/constants/notificationMatching.js';
import { NOTIFICATION_TYPE } from '~/constants/notification.js';
import { DAY_MS } from '~/constants/time.js';
import { openDeadlineFilter } from '~/utils/deadline.js';
import { fetchAllPages } from '~/utils/fetchAllPages.js';
import { orderByRelevance } from '~/utils/scholarship/scholarshipFilter.js';

/** Truy vấn của mail mời quay lại (mức 3). */
class ComebackModel {
  /**
   * Người cần mời quay lại: [{ id, last_seen }]. last_seen = lần dùng web gần nhất, lấy từ phiên còn trong bảng (tính cả
   * phiên đã đăng xuất) hoặc users.last_seen_at khi phiên đã bị dọn. Hai mốc: vắng đủ COMEBACK_AFTER_DAYS và đủ
   * COMEBACK_SECOND_AFTER_DAYS ngày; mỗi mốc một lần, cách mức 3 trước đó ít nhất COMEBACK_GAP_DAYS ngày, vắng quá
   * COMEBACK_STOP_AFTER_DAYS ngày thì thôi. Vừa nghỉ gần nhất đứng trước.
   */
  async findInactiveUsers(now, limit) {
    const { rows } = await database.query(
      `WITH seen AS (
         SELECT u.id, GREATEST(u.last_seen_at, max(s.last_used_at)) AS last_seen
         FROM users u LEFT JOIN user_sessions s ON s.user_id = u.id
         WHERE u.is_active
         GROUP BY u.id
       ), away AS (
         SELECT id, last_seen, last_seen + make_interval(days =>
           CASE WHEN last_seen <= $1::timestamptz - make_interval(days => $3) THEN $3::int ELSE $2::int END) AS milestone_at
         FROM seen
         WHERE last_seen <= $1::timestamptz - make_interval(days => $2)
           AND last_seen > $1::timestamptz - make_interval(days => $4)
       )
       SELECT a.id, a.last_seen
       FROM away a
       WHERE NOT EXISTS (
         SELECT 1 FROM notifications n
         WHERE n.user_id = a.id AND n.type = $5 AND n.match_level = $6
           AND (n.created_at >= a.milestone_at OR n.created_at > $1::timestamptz - make_interval(days => $7)))
       ORDER BY a.last_seen DESC
       LIMIT $8`,
      [
        now.toISOString(), COMEBACK_AFTER_DAYS, COMEBACK_SECOND_AFTER_DAYS, COMEBACK_STOP_AFTER_DAYS,
        NOTIFICATION_TYPE.NEW_MATCH, MATCH_LEVEL.INTEREST, COMEBACK_GAP_DAYS, limit,
      ]
    );
    return rows;
  }

  /** Mọi học bổng đang mở và còn ít nhất COMEBACK_MIN_DAYS_LEFT ngày, đủ cột so thói quen và hồ sơ (comebackMatch.service). */
  async findOpenScholarships(now) {
    const earliestDeadline = new Date(now.getTime() + COMEBACK_MIN_DAYS_LEFT * DAY_MS);
    const enoughTime = openDeadlineFilter(earliestDeadline);
    return fetchAllPages(() => {
      const query = getSupabase().from('scholarships').select(FOR_YOU_CANDIDATE_COLUMNS);
      const open = query.eq('is_active', true).or(enoughTime);
      return orderByRelevance(open).order('id', { ascending: true });
    });
  }
}

export default new ComebackModel();
