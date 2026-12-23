import * as database from '~/configs/database.config.js';
import { buildWhere, toLikePattern } from '~/utils/sqlFilter.js';
import { toOffset } from '~/utils/pagination.js';

const FROM = 'FROM notifications n JOIN users u ON u.id = n.user_id JOIN scholarships s ON s.id = n.scholarship_id';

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
        `SELECT n.id, n.type, n.milestone, n.read_at, n.created_at, u.email, s.title AS scholarship_title
         ${FROM} ${where}
         ORDER BY n.created_at DESC, n.id LIMIT $${next} OFFSET $${next + 1}`,
        [...params, limit, toOffset({ page, limit })]
      ),
    ]);
    return { rows: notifications.rows, total: count.total };
  }
}

export default new NotificationModel();
