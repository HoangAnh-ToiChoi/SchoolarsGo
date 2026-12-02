import { useState } from 'react';

import { useUnlockUserLogin, useUpdateUserRole, useUpdateUserStatus } from '~/hooks/useAdmin';

const CLOSED = { open: false, user: null };

// Đổi role (hỏi bằng confirm của trình duyệt) và khóa / mở tài khoản (hỏi bằng hộp xác nhận)
export function useUserActions() {
  const [confirmModal, setConfirmModal] = useState(CLOSED);
  const updateRole = useUpdateUserRole();
  const updateStatus = useUpdateUserStatus();
  const unlockLogin = useUnlockUserLogin();

  const changeRole = (userId, newRole) => {
    if (!window.confirm(`Đổi role thành "${newRole}"?`)) return;
    updateRole.mutate({ id: userId, role: newRole });
  };

  // Mở khóa đăng nhập (người dùng nhập sai mật khẩu nhiều lần), khác với khóa tài khoản
  const unlockUserLogin = (user) => {
    if (!window.confirm(`Mở khóa đăng nhập cho ${user.email}?`)) return;
    unlockLogin.mutate(user.id);
  };

  const askToggleStatus = (user) => setConfirmModal({ open: true, user });
  const closeConfirm = () => setConfirmModal(CLOSED);

  const confirmStatus = () => {
    const { user } = confirmModal;
    // Giữ hành vi cũ: đảo thẳng is_active (thiếu trường thì gửi isActive = true)
    updateStatus.mutate({ id: user.id, isActive: !user.is_active });
    setConfirmModal(CLOSED);
  };

  return {
    changeRole,
    isRolePending: updateRole.isPending,
    unlockUserLogin,
    isUnlockPending: unlockLogin.isPending,
    askToggleStatus,
    isStatusPending: updateStatus.isPending,
    confirmModal,
    closeConfirm,
    confirmStatus,
  };
}
