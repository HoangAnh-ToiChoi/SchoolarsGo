import { useEffect, useRef, useState } from 'react';
import { ExclamationCircleIcon } from '@heroicons/react/20/solid';

import { Button } from '~/components/ui/button';

// Popup nối Google: email đã có tài khoản mật khẩu, lần đầu nối phải nhập mật khẩu (chứng minh là chủ tài khoản ở cả hai phía).
// Dùng thẻ <dialog> của trình duyệt: có lớp nền mờ, Esc để đóng, giữ con trỏ bàn phím trong popup
export default function GoogleLinkForm({ email, errorMessage, isPending, onSubmit, onCancel }) {
  const dialogRef = useRef(null);
  const [password, setPassword] = useState('');

  useEffect(() => {
    const dialog = dialogRef.current;
    if (dialog && !dialog.open) dialog.showModal();
    return () => dialog?.close();
  }, []);

  const handleSubmit = (e) => {
    e.preventDefault();
    if (password) onSubmit(password);
  };

  // Esc: trình duyệt tự đóng <dialog>; báo lên để component cha bỏ trạng thái nối
  const handleCancel = (e) => {
    e.preventDefault();
    onCancel();
  };

  return (
    <dialog
      ref={dialogRef}
      onCancel={handleCancel}
      aria-labelledby="googleLinkTitle"
      className="m-auto w-full max-w-md rounded-panel border border-line bg-surface p-0 text-left text-fg shadow-menu backdrop:bg-neutral-900/45"
    >
      <form onSubmit={handleSubmit} className="flex flex-col gap-3 p-6">
        <h2 id="googleLinkTitle" className="text-card-title text-heading">Nối tài khoản Google</h2>
        <p className="text-ui text-fg-muted">
          <span className="break-all font-semibold text-heading">{email}</span> đã có tài khoản. Nhập mật khẩu của tài khoản này để nối với Google. Từ lần sau bấm Google là vào thẳng.
        </p>
        <label htmlFor="googleLinkPassword" className="text-label font-semibold text-heading">
          Mật khẩu ScholarsGo
        </label>
        <input
          id="googleLinkPassword"
          type="password"
          autoComplete="current-password"
          autoFocus
          required
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          className="h-control rounded-inner border border-line bg-surface px-3.5 text-ui text-heading outline-none transition-colors focus:border-brand-600 focus-visible:ring-2 focus-visible:ring-ring/20"
        />
        {errorMessage && (
          <p role="alert" className="flex items-start gap-1.5 text-label font-medium text-urgent-fg">
            <ExclamationCircleIcon className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
            <span>{errorMessage}</span>
          </p>
        )}
        <div className="mt-2 flex gap-2">
          <Button type="submit" disabled={isPending || !password} className="flex-1">
            {isPending ? 'Đang nối…' : 'Nối và đăng nhập'}
          </Button>
          <Button type="button" variant="outline" onClick={onCancel}>
            Hủy
          </Button>
        </div>
      </form>
    </dialog>
  );
}
