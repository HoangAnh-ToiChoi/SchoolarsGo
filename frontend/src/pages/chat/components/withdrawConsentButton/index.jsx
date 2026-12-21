import { useState } from 'react';

import { Button } from '~/components/ui/button';
import { Dialog, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '~/components/ui/dialog';
import { useSaveConsent } from '~/pages/chat/hooks';

// Rút lại đồng ý: câu hỏi sau trả lời ở chế độ cơ bản; hội thoại đã lưu vẫn còn tới khi người dùng tự xóa
export default function WithdrawConsentButton({ disabled }) {
  const [open, setOpen] = useState(false);
  const { mutate, isPending, isError, error, reset } = useSaveConsent();

  const close = () => {
    setOpen(false);
    reset();
  };

  return (
    <>
      <Button type="button" variant="ghost" size="sm" onClick={() => setOpen(true)} disabled={disabled}>
        Rút lại đồng ý
      </Button>
      <Dialog open={open} onOpenChange={(next) => !next && close()} dismissible={!isPending} className="max-w-lg">
        <DialogHeader>
          <DialogTitle>Rút lại đồng ý?</DialogTitle>
          <DialogDescription>
            Câu hỏi tiếp theo sẽ được trả lời ở chế độ cơ bản, không gửi cho AI, cho tới khi bạn bật lại. Hội thoại đã lưu vẫn
            giữ, muốn xóa thì xóa từng hội thoại trong danh sách.
          </DialogDescription>
        </DialogHeader>
        {isError && (
          <p role="alert" className="mt-4 text-ui text-urgent-fg">
            {error?.message || 'Không lưu được, vui lòng thử lại.'}
          </p>
        )}
        <DialogFooter>
          <Button type="button" variant="outline" onClick={close} disabled={isPending}>
            Giữ đồng ý
          </Button>
          <Button type="button" variant="destructive" disabled={isPending} onClick={() => mutate({ chat: false, shareQuestions: false })}>
            {isPending ? 'Đang lưu…' : 'Rút lại'}
          </Button>
        </DialogFooter>
      </Dialog>
    </>
  );
}
