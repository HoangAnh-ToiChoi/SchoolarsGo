import { useAdminMutation } from '~/hooks/useAdminMutation';
import { useConfirm } from '~/hooks/useConfirm';
import { getRoleConfirmText, getStatusConfirmText, getUnlockConfirmText, isUserActive } from '~/pages/users/helpers';
import adminService from '~/services/admin.service';

// Đổi quyền và khóa tài khoản đều đá phiên của người đó nên danh sách phiên cũng phải tải lại
const INVALIDATE = ['users', 'sessions'];

/** Mọi thao tác lên tài khoản: hỏi lại bằng hộp xác nhận rồi mới gọi API. */
export function useUserActions() {
  const { ask, dialogProps } = useConfirm();
  const role = useAdminMutation(({ id, nextRole }) => adminService.updateUserRole(id, nextRole), { invalidate: INVALIDATE, success: 'Đã đổi quyền' });
  const status = useAdminMutation(({ id, isActive }) => adminService.updateUserStatus(id, isActive), { invalidate: INVALIDATE, success: 'Đã đổi trạng thái tài khoản' });
  const unlock = useAdminMutation((id) => adminService.unlockUserLogin(id), { invalidate: ['users'], success: 'Đã mở khóa đăng nhập' });

  const toggleRole = (user) => {
    const nextRole = user.role === 'admin' ? 'user' : 'admin';
    ask({ ...getRoleConfirmText(user), onConfirm: () => role.mutate({ id: user.id, nextRole }) });
  };
  const toggleStatus = (user) => {
    const isActive = !isUserActive(user);
    ask({ ...getStatusConfirmText(user), onConfirm: () => status.mutate({ id: user.id, isActive }) });
  };
  const unlockLogin = (user) => ask({ ...getUnlockConfirmText(user), onConfirm: () => unlock.mutate(user.id) });

  return { toggleRole, toggleStatus, unlockLogin, isPending: role.isPending || status.isPending || unlock.isPending, dialogProps };
}
