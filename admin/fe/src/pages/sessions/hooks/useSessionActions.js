import { useAdminMutation } from '~/hooks/useAdminMutation';
import { useConfirm } from '~/hooks/useConfirm';
import adminService from '~/services/admin.service';

/** Đăng xuất từ xa: hỏi lại bằng hộp xác nhận rồi mới gọi API. */
export function useSessionActions() {
  const { ask, dialogProps } = useConfirm();
  const revoke = useAdminMutation((id) => adminService.revokeSession(id), { invalidate: ['sessions'], success: 'Đã đăng xuất phiên' });

  const askRevoke = (session) => ask({
    title: 'Đăng xuất từ xa',
    description: `${session.email} sẽ bị đăng xuất khỏi thiết bị "${session.device_name || 'không rõ'}" ngay lập tức. Các thiết bị khác không bị ảnh hưởng.`,
    confirmLabel: 'Đăng xuất',
    variant: 'destructive',
    onConfirm: () => revoke.mutate(session.id),
  });

  return { askRevoke, isPending: revoke.isPending, dialogProps };
}
