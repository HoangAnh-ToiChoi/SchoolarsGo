import * as database from '~/configs/database.config.js';
import { ADMIN_ROLE, SESSION_REVOKE_REASON } from '~/constants/auth.js';
import { AUDIT_ACTION, AUDIT_TARGET } from '~/constants/audit.js';
import auditLogModel from '~/models/auditLog.model.js';
import { buildWhere, toLikePattern } from '~/utils/sqlFilter.js';
import { toOffset } from '~/utils/pagination.js';

// users.created_at là TIMESTAMP không múi giờ (giờ UTC): gắn lại múi giờ để không lệch 7 tiếng
const USER_COLUMNS = `id, email, full_name, role, is_active, last_login_at, created_at AT TIME ZONE 'UTC' AS created_at,
  login_lock_level, login_locked_until, login_blocked_at`;

class UserModel {
  findCredentialsByEmail(email) {
    return database.queryOne(
      `SELECT id, email, full_name, password_hash, role, is_active, login_lock_level, login_locked_until, login_blocked_at
       FROM users WHERE email = $1`,
      [email]
    );
  }

  /** Tài khoản đã nối Google (đăng nhập Google ở web sinh viên ghi google_sub). */
  findCredentialsByGoogleSub(googleSub) {
    return database.queryOne(
      `SELECT id, email, full_name, role, is_active
       FROM users WHERE google_sub = $1`,
      [googleSub]
    );
  }

  updateLastLogin(id) {
    return database.query('UPDATE users SET last_login_at = now() WHERE id = $1', [id]);
  }

  async findPage({ role, status, search, page, limit }) {
    const isActive = status && status === 'active';
    const pattern = search && toLikePattern(search);
    const { where, params } = buildWhere([
      [role, p => `role = ${p}`],
      [isActive, p => `is_active = ${p}`],
      [pattern, p => `(email ILIKE ${p} OR full_name ILIKE ${p})`],
    ]);
    const next = params.length + 1;
    const [count, users] = await Promise.all([
      database.queryOne(`SELECT COUNT(*)::int AS total FROM users ${where}`, params),
      database.query(
        `SELECT ${USER_COLUMNS} FROM users ${where}
         ORDER BY users.created_at DESC, id LIMIT $${next} OFFSET $${next + 1}`,
        [...params, limit, toOffset({ page, limit })]
      ),
    ]);
    return { rows: users.rows, total: count.total };
  }

  /** Đổi quyền + đá mọi phiên + ghi nhật ký. Trả { user } hoặc { isLastAdmin: true } khi không còn admin nào khác. */
  changeRole(id, role, actor) {
    return database.runInTransaction(client => this.#changeRoleIn(client, id, role, actor));
  }

  async #changeRoleIn(client, id, role, actor) {
    if (role !== ADMIN_ROLE && !(await this.#hasOtherAdmin(client, id))) return { isLastAdmin: true };

    const before = await this.#lockUser(client, id);
    if (!before || before.role === role) return { user: before };

    const user = await this.#update(client, 'role', role, id);
    await this.#revokeSessions(client, id, SESSION_REVOKE_REASON.ROLE_CHANGED);
    await this.#log(client, actor, AUDIT_ACTION.USER_ROLE_CHANGED, user, { from: before.role, to: role });
    return { user };
  }

  /** Khóa / mở tài khoản + đá mọi phiên khi khóa + ghi nhật ký. */
  changeStatus(id, isActive, actor) {
    return database.runInTransaction(client => this.#changeStatusIn(client, id, isActive, actor));
  }

  async #changeStatusIn(client, id, isActive, actor) {
    if (!isActive && !(await this.#hasOtherAdmin(client, id))) return { isLastAdmin: true };

    const before = await this.#lockUser(client, id);
    if (!before || before.is_active === isActive) return { user: before };

    const user = await this.#update(client, 'is_active', isActive, id);
    if (!isActive) await this.#revokeSessions(client, id, SESSION_REVOKE_REASON.LOCKED);
    const action = isActive ? AUDIT_ACTION.USER_UNLOCKED : AUDIT_ACTION.USER_LOCKED;
    await this.#log(client, actor, action, user);
    return { user };
  }

  /** Xóa trạng thái khóa do nhập sai mật khẩu (khác với khóa tài khoản is_active). */
  unlockLogin(id, actor) {
    return database.runInTransaction(client => this.#unlockLoginIn(client, id, actor));
  }

  async #unlockLoginIn(client, id, actor) {
    const { rows } = await client.query(
      `UPDATE users SET failed_login_count = 0, login_lock_level = 0, login_locked_until = NULL, login_blocked_at = NULL
       WHERE id = $1 RETURNING ${USER_COLUMNS}`,
      [id]
    );
    const user = rows[0];
    if (user) await this.#log(client, actor, AUDIT_ACTION.LOGIN_UNLOCKED, user);
    return user;
  }

  // Khóa dòng của mọi admin đang hoạt động (theo id để không deadlock): hai admin hạ quyền nhau cùng lúc
  // thì người sau phải chờ, rồi đọc lại danh sách đã đổi và bị chặn
  async #hasOtherAdmin(client, id) {
    const { rows } = await client.query(
      'SELECT id FROM users WHERE role = $1 AND is_active ORDER BY id FOR UPDATE',
      [ADMIN_ROLE]
    );
    return rows.some(admin => admin.id !== id);
  }

  async #lockUser(client, id) {
    const { rows } = await client.query(`SELECT ${USER_COLUMNS} FROM users WHERE id = $1 FOR UPDATE`, [id]);
    return rows[0];
  }

  // column là chữ viết sẵn trong file này ('role' | 'is_active'), không bao giờ đến từ request
  async #update(client, column, value, id) {
    const { rows } = await client.query(
      `UPDATE users SET ${column} = $1, updated_at = now() WHERE id = $2 RETURNING ${USER_COLUMNS}`,
      [value, id]
    );
    return rows[0];
  }

  #revokeSessions(client, id, reason) {
    return client.query(
      'UPDATE user_sessions SET revoked_at = now(), revoked_reason = $2 WHERE user_id = $1 AND revoked_at IS NULL',
      [id, reason]
    );
  }

  #log(client, actor, action, user, details) {
    const target = { targetType: AUDIT_TARGET.USER, targetId: user.id, targetLabel: user.email };
    return auditLogModel.insert(client, { actor, action, details, ...target });
  }
}

export default new UserModel();
