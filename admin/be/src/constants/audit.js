// Thao tác được ghi vào admin_audit_logs. FE có nhãn tiếng Việt cho từng mã (admin/fe/src/pages/auditLogs/constants)
const AUDIT_ACTION = Object.freeze({
  USER_ROLE_CHANGED: 'user_role_changed',
  USER_LOCKED: 'user_locked',
  USER_UNLOCKED: 'user_unlocked',
  LOGIN_UNLOCKED: 'login_unlocked',
  SESSION_REVOKED: 'session_revoked',
  SCHOLARSHIP_CREATED: 'scholarship_created',
  SCHOLARSHIP_UPDATED: 'scholarship_updated',
  SCHOLARSHIP_FEATURED: 'scholarship_featured',
  SCHOLARSHIP_DELETED: 'scholarship_deleted',
  JOB_RUN: 'job_run',
});
const AUDIT_ACTIONS = Object.freeze(Object.values(AUDIT_ACTION));

const AUDIT_TARGET = Object.freeze({ USER: 'user', SESSION: 'session', SCHOLARSHIP: 'scholarship', JOB: 'job' });

export { AUDIT_ACTION, AUDIT_ACTIONS, AUDIT_TARGET };
