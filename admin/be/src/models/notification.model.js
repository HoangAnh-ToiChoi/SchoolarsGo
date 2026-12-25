import * as database from '~/configs/database.config.js';
import { OUTBOX_ERROR_PREVIEW } from '~/constants/notification.js';
import { buildWhere, toLikePattern } from '~/utils/sqlFilter.js';
import { toOffset } from '~/utils/pagination.js';

const FROM = 'FROM notifications n JOIN users u ON u.id = n.user_id JOIN scholarships s ON s.id = n.scholarship_id';
const OUTBOX_FROM = 'FROM email_outbox o';

class NotificationModel {
  async findPage({ type, search, page, limit }) {
    const pattern = search && toLikePattern(search);
    const { where, params } = buildWhere([
      [type, p => `n.type = ${p}`],
      [pattern, p => `(u.email ILIKE ${p} OR s.title ILIKE ${p})`],
    ]);
    const next = params.length + 1;
    const [count, notifications] = await Promise.all([
      database.queryOne(`SELECT COUNT(*)::int AS total ${FROM} ${where}`, params),
      database.query(
        `SELECT n.id, n.type, n.milestone, n.match_level, n.read_at, n.opened_at, n.dismissed_at, n.created_at,
                u.email, s.title AS scholarship_title
         ${FROM} ${where}
         ORDER BY n.created_at DESC, n.id LIMIT $${next} OFFSET $${next + 1}`,
        [...params, limit, toOffset({ page, limit })]
      ),
    ]);
    return { rows: notifications.rows, total: count.total };
  }

  /** Nhật ký gửi mail: mới nhất trước, lọc theo trạng thái / email / tiêu đề. */
  async findOutboxPage({ status, search, page, limit }) {
    const pattern = search && toLikePattern(search);
    const { where, params } = buildWhere([
      [status, p => `o.status = ${p}`],
      [pattern, p => `(o.to_email ILIKE ${p} OR o.subject ILIKE ${p})`],
    ]);
    const next = params.length + 1;
    const [count, mails] = await Promise.all([
      database.queryOne(`SELECT COUNT(*)::int AS total ${OUTBOX_FROM} ${where}`, params),
      database.query(
        `SELECT o.id, o.kind, o.to_email, o.subject, o.status, o.attempts, o.next_attempt_at, o.sent_at,
                LEFT(o.last_error, ${OUTBOX_ERROR_PREVIEW}) AS last_error, o.created_at
         ${OUTBOX_FROM} ${where}
         ORDER BY o.created_at DESC, o.id LIMIT $${next} OFFSET $${next + 1}`,
        [...params, limit, toOffset({ page, limit })]
      ),
    ]);
    return { rows: mails.rows, total: count.total };
  }

  /** Mỗi mức "học bổng mới" (và nhắc hạn): đã tạo / đã mở / "Không quan tâm" từ mốc `since`. */
  async countByLevelSince(since) {
    const { rows } = await database.query(
      `SELECT n.type, n.match_level,
              COUNT(*)::int AS created,
              COUNT(n.opened_at)::int AS opened,
              COUNT(n.dismissed_at)::int AS dismissed
       FROM notifications n
       WHERE n.created_at >= $1
       GROUP BY n.type, n.match_level`,
      [since]
    );
    return rows;
  }

  /** Số mail theo trạng thái từ mốc `since`. */
  async countOutboxSince(since) {
    const { rows } = await database.query(
      `SELECT o.status, COUNT(*)::int AS total ${OUTBOX_FROM} WHERE o.created_at >= $1 GROUP BY o.status`,
      [since]
    );
    return rows;
  }
}

export default new NotificationModel();
