import * as database from '~/configs/database.config.js';
import { buildWhere, toLikePattern } from '~/utils/sqlFilter.js';
import { toOffset } from '~/utils/pagination.js';

const FROM = 'FROM applications a JOIN users u ON u.id = a.user_id JOIN scholarships s ON s.id = a.scholarship_id';

// Chỉ đọc. Không trả notes, checklist, documents_used: ghi chú và giấy tờ riêng của sinh viên, admin không cần xem
class ApplicationModel {
  async findPage({ status, search, page, limit }) {
    const pattern = search && toLikePattern(search);
    const { where, params } = buildWhere([
      [status, p => `a.status = ${p}`],
      [pattern, p => `(u.email ILIKE ${p} OR u.full_name ILIKE ${p} OR s.title ILIKE ${p})`],
    ]);
    const next = params.length + 1;
    const [count, applications] = await Promise.all([
      database.queryOne(`SELECT COUNT(*)::int AS total ${FROM} ${where}`, params),
      database.query(
        `SELECT a.id, a.status, a.applied_at AT TIME ZONE 'UTC' AS applied_at, a.updated_at AT TIME ZONE 'UTC' AS updated_at,
                u.email, u.full_name, s.title AS scholarship_title, TO_CHAR(s.deadline, 'YYYY-MM-DD') AS deadline
         ${FROM} ${where}
         ORDER BY a.updated_at DESC, a.id LIMIT $${next} OFFSET $${next + 1}`,
        [...params, limit, toOffset({ page, limit })]
      ),
    ]);
    return { rows: applications.rows, total: count.total };
  }
}

export default new ApplicationModel();
