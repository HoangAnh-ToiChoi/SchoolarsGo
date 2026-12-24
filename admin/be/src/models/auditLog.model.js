import * as database from '~/configs/database.config.js';
import { buildWhere } from '~/utils/sqlFilter.js';
import { toOffset } from '~/utils/pagination.js';

class AuditLogModel {
  /** Ghi một dòng bằng client của transaction đang chạy: thao tác bị ROLLBACK thì dòng nhật ký cũng mất theo. */
  async insert(client, { actor, action, targetType, targetId, targetLabel, details = {} }) {
    await client.query(
      `INSERT INTO admin_audit_logs (admin_id, admin_email, action, target_type, target_id, target_label, details, ip)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
      [actor.id, actor.email, action, targetType, targetId, targetLabel, JSON.stringify(details), actor.ip]
    );
  }

  /** Ghi một dòng riêng lẻ (thao tác không nằm trong database này, như chạy job ở ScholarGo-api). */
  async record(entry) {
    await database.runInTransaction(client => this.insert(client, entry));
  }

  async findPage({ action, page, limit }) {
    const { where, params } = buildWhere([[action, p => `action = ${p}`]]);
    const next = params.length + 1;
    const [count, logs] = await Promise.all([
      database.queryOne(`SELECT COUNT(*)::int AS total FROM admin_audit_logs ${where}`, params),
      database.query(
        `SELECT id, admin_email, action, target_type, target_id, target_label, details, ip, created_at
         FROM admin_audit_logs ${where}
         ORDER BY created_at DESC, id LIMIT $${next} OFFSET $${next + 1}`,
        [...params, limit, toOffset({ page, limit })]
      ),
    ]);
    return { rows: logs.rows, total: count.total };
  }
}

export default new AuditLogModel();
