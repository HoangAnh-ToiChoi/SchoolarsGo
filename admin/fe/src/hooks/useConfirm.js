import { useState } from 'react';

/** Hỏi lại trước thao tác khó hoàn tác: ask({ title, description, confirmLabel, variant, onConfirm }) mở <ConfirmDialog>. */
export function useConfirm() {
  const [request, setRequest] = useState(null);
  const close = () => setRequest(null);
  const confirm = () => {
    request.onConfirm();
    close();
  };

  return { ask: setRequest, dialogProps: { request, onClose: close, onConfirm: confirm } };
}
