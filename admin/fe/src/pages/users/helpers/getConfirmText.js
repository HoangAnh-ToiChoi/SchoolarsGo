import { isUserActive } from './isUserActive';

// Chữ của hộp xác nhận trước mỗi thao tác lên tài khoản
export function getStatusConfirmText(user) {
  if (isUserActive(user)) {
    return {
      title: 'Khóa tài khoản',
      description: `${user.email} sẽ bị đăng xuất khỏi mọi thiết bị và không đăng nhập được nữa cho tới khi mở lại.`,
      confirmLabel: 'Khóa tài khoản',
      variant: 'destructive',
    };
  }
  return { title: 'Mở tài khoản', description: `${user.email} sẽ đăng nhập lại được.`, confirmLabel: 'Mở tài khoản' };
}

export function getRoleConfirmText(user) {
  if (user.role === 'admin') {
    return {
      title: 'Bỏ quyền quản trị',
      description: `${user.email} sẽ bị đăng xuất và không vào được trang quản trị nữa.`,
      confirmLabel: 'Bỏ quyền',
      variant: 'destructive',
    };
  }
  return {
    title: 'Cấp quyền quản trị',
    description: `${user.email} sẽ xem và sửa được mọi dữ liệu ở trang này, kể cả khóa tài khoản người khác.`,
    confirmLabel: 'Cấp quyền',
  };
}

export function getUnlockConfirmText(user) {
  return {
    title: 'Mở khóa đăng nhập',
    description: `${user.email} đang bị chặn vì nhập sai mật khẩu nhiều lần. Mở khóa để thử lại ngay.`,
    confirmLabel: 'Mở khóa',
  };
}
