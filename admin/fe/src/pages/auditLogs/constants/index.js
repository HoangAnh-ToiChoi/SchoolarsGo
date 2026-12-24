export const AUDIT_COLUMNS = [{ label: 'Lúc' }, { label: 'Quản trị viên' }, { label: 'Việc đã làm' }, { label: 'Đối tượng' }, { label: 'IP' }];

// Mã thao tác lấy từ admin/be/src/constants/audit.js
export const ACTION_LABELS = {
  user_role_changed: 'Đổi quyền',
  user_locked: 'Khóa tài khoản',
  user_unlocked: 'Mở tài khoản',
  login_unlocked: 'Mở khóa đăng nhập',
  session_revoked: 'Đăng xuất từ xa',
  scholarship_created: 'Thêm học bổng',
  scholarship_updated: 'Sửa học bổng',
  scholarship_featured: 'Đổi nổi bật',
  scholarship_deleted: 'Xóa học bổng',
  job_run: 'Chạy job ngay',
};

const actionOptions = Object.entries(ACTION_LABELS).map(([value, label]) => ({ value, label }));
export const AUDIT_SELECTS = [{ key: 'action', label: 'Mọi thao tác', options: actionOptions }];

export const ROLE_LABELS = { user: 'sinh viên', admin: 'quản trị viên' };

export const FIELD_LABELS = {
  title: 'tên', provider: 'tổ chức', country: 'quốc gia', degree: 'bậc học', language: 'ngôn ngữ', coverage: 'hình thức', amount: 'giá trị',
  deadline: 'hạn nộp', summary: 'mô tả', requirements: 'yêu cầu', eligible_nationalities: 'quốc tịch', max_age: 'tuổi tối đa',
  field_of_study: 'ngành', min_gpa: 'GPA', min_ielts: 'IELTS', is_featured: 'nổi bật', is_active: 'hiển thị',
};
