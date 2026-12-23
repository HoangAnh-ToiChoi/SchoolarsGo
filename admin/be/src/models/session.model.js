import * as database from '~/configs/database.config.js';
import { SESSION_REVOKE_REASON, SESSION_TOUCH_INTERVAL_SECONDS } from '~/constants/auth.js';
import { AUDIT_ACTION, AUDIT_TARGET } from '~/constants/audit.js';
import auditLogModel from '~/models/auditLog.model.js';
import { buildWhere, toLikePattern } from '~/utils/sqlFilter.js';
import { toOffset } from '~/utils/pagination.js';

const ALIVE = 's.revoked_at IS NULL AND s.expires_at > now()';

class SessionModel {
  create({ sessionId, userId, refreshTokenHash, expiresAt, deviceName }) {
    return database.query(
      `INSERT INTO user_sessions (id, user_id, refresh_token_hash, expires_at, device_name)
       VALUES ($1, $2, $3, $4, $5)`,
      [sessionId, userId, refreshTokenHash, expiresAt, deviceName]
    );
  }

  // Cập nhật last_used_at (tối đa 1 lần / phút) và đọc quyền mới nhất trong cùng một lượt gọi
  findActiveWithUser(sessionId) {
    return database.queryOne(
      `WITH touched AS (
         UPDATE user_sessions SET last_used_at = now()
         WHERE id = $1 AND revoked_at IS NULL AND last_used_at < now() - make_interval(secs => $2)
       )
       SELECT s.id, s.user_id, u.role, u.is_active, u.email, u.full_name
       FROM user_sessions s JOIN users u ON u.id = s.user_id
       WHERE s.id = $1 AND ${ALIVE}`,
      [sessionId, SESSION_TOUCH_INTERVAL_SECONDS]
    );
  }

  findForRefresh(sessionId) {
    return database.queryOne(
      `SELECT s.id, s.user_id, s.refresh_token_hash, s.previous_token_hash, s.rotated_at,
              u.role, u.is_active, u.email, u.full_name
       FROM user_sessions s JOIN users u ON u.id = s.user_id
       WHERE s.id = $1 AND ${ALIVE}`,
      [sessionId]
    );
  }

  rotate(id, { refreshTokenHash, previousTokenHash, expiresAt }) {
    return database.queryOne(
      `UPDATE user_sessions SET refresh_token_hash = $2, previous_token_hash = $3, rotated_at = now(),
         expires_at = $4, last_used_at = now()
       WHERE id = $1 AND revoked_at IS NULL AND refresh_token_hash = $3 RETURNING id`,
      [id, refreshTokenHash, previousTokenHash, expiresAt]
    );
  }

  revoke(id, reason) {
    return database.query(
      'UPDATE user_sessions SET revoked_at = now(), revoked_reason = $2 WHERE id = $1 AND revoked_at IS NULL',
      [id, reason]
    );
  }

  /** Phiên còn sống của mọi người. Không trả refresh_token_hash ra ngoài. */
  async findActivePage({ search, page, limit }) {
    const pattern = search && toLikePattern(search);
    const { where, params } = buildWhere([
      [true, p => `${ALIVE} AND ${p}::boolean`],
      [pattern, p => `(u.email ILIKE ${p} OR u.full_name ILIKE ${p})`],
    ]);
    const next = params.length + 1;
    const [count, sessions] = await Promise.all([
      database.queryOne(
        `SELECT COUNT(*)::int AS total FROM user_sessions s JOIN users u ON u.id = s.user_id ${where}`,
        params
      ),
      database.query(
        `SELECT s.id, s.device_name, s.last_used_at, s.created_at, u.email, u.full_name, u.role
         FROM user_sessions s JOIN users u ON u.id = s.user_id ${where}
         ORDER BY s.last_used_at DESC, s.id LIMIT $${next} OFFSET $${next + 1}`,
        [...params, limit, toOffset({ page, limit })]
      ),
    ]);
    return { rows: sessions.rows, total: count.total };
  }

  /** Đăng xuất từ xa + ghi nhật ký. Trả dòng phiên, hoặc undefined khi phiên không còn. */
  revokeByAdmin(id, actor) {
    return database.runInTransaction(client => this.#revokeByAdminIn(client, id, actor));
  }

  async #revokeByAdminIn(client, id, actor) {
    const { rows } = await client.query(
      `UPDATE user_sessions s SET revoked_at = now(), revoked_reason = $2 FROM users u
       WHERE s.id = $1 AND u.id = s.user_id AND s.revoked_at IS NULL
       RETURNING s.id, s.device_name, u.email`,
      [id, SESSION_REVOKE_REASON.ADMIN_REVOKED]
    );
    const session = rows[0];
    if (!session) return undefined;

    await auditLogModel.insert(client, {
      actor,
      action: AUDIT_ACTION.SESSION_REVOKED,
      targetType: AUDIT_TARGET.SESSION,
      targetId: session.id,
      targetLabel: session.email,
      details: { device: session.device_name },
    });
    return session;
  }
}

export default new SessionModel();
