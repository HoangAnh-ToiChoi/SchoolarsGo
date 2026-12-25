export const USER_COLUMNS = [
  { label: 'Người dùng' }, { label: 'Quyền' }, { label: 'Trạng thái' }, { label: 'Đăng ký' }, { label: 'Vào gần nhất' },
  { label: 'Thao tác', isRight: true },
];

export const ROLE_LABELS = { user: 'Sinh viên', admin: 'Quản trị viên' };

export const USER_SELECTS = [
  { key: 'role', label: 'Mọi quyền', options: [{ value: 'user', label: 'Sinh viên' }, { value: 'admin', label: 'Quản trị viên' }] },
  { key: 'status', label: 'Mọi trạng thái', options: [{ value: 'active', label: 'Đang hoạt động' }, { value: 'inactive', label: 'Đã khóa' }] },
];
