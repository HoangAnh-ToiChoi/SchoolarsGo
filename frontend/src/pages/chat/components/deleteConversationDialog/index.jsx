import { Button } from '~/components/ui/button';
import { Dialog, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '~/components/ui/dialog';

// Lỗi hiện ngay trong hộp thoại: toast nằm dưới backdrop của <dialog> nên bị che
export default function DeleteConversationDialog({ conversation, onClose, onConfirm, isPending, errorMessage }) {
  return (
    <Dialog open={Boolean(conversation)} onOpenChange={(open) => !open && onClose()} dismissible={!isPending} className="max-w-lg">
      <DialogHeader>
        <DialogTitle>Xóa hội thoại?</DialogTitle>
        <DialogDescription>
          “{conversation?.title || 'Hội thoại'}” và toàn bộ tin nhắn sẽ bị xóa hẳn, không khôi phục được.
        </DialogDescription>
      </DialogHeader>
      {errorMessage && (
        <p role="alert" className="mt-4 text-ui text-urgent-fg">
          {errorMessage}
        </p>
      )}
      <DialogFooter>
        <Button type="button" variant="outline" onClick={onClose} disabled={isPending}>
          Giữ lại
        </Button>
        <Button type="button" variant="destructive" onClick={onConfirm} disabled={isPending}>
          {isPending ? 'Đang xóa…' : 'Xóa hội thoại'}
        </Button>
      </DialogFooter>
    </Dialog>
  );
}
