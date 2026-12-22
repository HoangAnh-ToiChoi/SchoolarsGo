import { Dialog, DialogHeader, DialogTitle } from '~/components/ui/dialog';

// Khung hộp thoại thêm / sửa học bổng dùng thẻ <dialog> gốc (Esc, focus trap, top-layer)
export default function ModalFrame({ title, onClose, dismissible = true, children }) {
  return (
    <Dialog open onOpenChange={(open) => !open && onClose()} dismissible={dismissible}>
      <DialogHeader className="border-b border-line pb-4">
        <DialogTitle>{title}</DialogTitle>
      </DialogHeader>
      {children}
    </Dialog>
  );
}
