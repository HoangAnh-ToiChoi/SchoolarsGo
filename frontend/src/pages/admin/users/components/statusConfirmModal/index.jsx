import { Button } from '~/components/ui/button';
import { Dialog, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '~/components/ui/dialog';
import { getStatusConfirmText } from '~/pages/admin/users/helpers';

// Hộp xác nhận khóa / mở tài khoản dùng thẻ <dialog> gốc (bỏ components/legacy/Modal)
export default function StatusConfirmModal({ confirmModal, onClose, onConfirm, isPending }) {
  const { title, description, confirmLabel, confirmVariant } = getStatusConfirmText(confirmModal.user);
  return (
    <Dialog
      open={confirmModal.open}
      onOpenChange={(open) => !open && onClose()}
      dismissible={!isPending}
      className="max-w-md"
    >
      <DialogHeader>
        <DialogTitle>{title}</DialogTitle>
        <DialogDescription>{description}</DialogDescription>
      </DialogHeader>
      <DialogFooter>
        <Button type="button" variant="outline" onClick={onClose} disabled={isPending}>
          Hủy
        </Button>
        <Button type="button" variant={confirmVariant} onClick={onConfirm} disabled={isPending}>
          {confirmLabel}
        </Button>
      </DialogFooter>
    </Dialog>
  );
}
