// Hằng số của khu quản trị (admin.service)

const ADMIN_VALID_ROLES = Object.freeze(['user', 'admin']);

// Bậc học do admin nhập / lưu lại là đã xác nhận (xem RECOMMEND_TRUSTED_DEGREE_SOURCES)
const ADMIN_DEGREE_SOURCE = 'admin';

// Yêu cầu xét điều kiện admin nhập tay (bộ kéo học bổng không điền). Tuổi khớp CHECK của migration 008
const ADMIN_MAX_AGE_MIN = 10;
const ADMIN_MAX_AGE_MAX = 100;
const ADMIN_MAX_NATIONALITIES = 50;

export { ADMIN_DEGREE_SOURCE, ADMIN_VALID_ROLES, ADMIN_MAX_AGE_MIN, ADMIN_MAX_AGE_MAX, ADMIN_MAX_NATIONALITIES };
