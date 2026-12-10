import { useEffect, useRef, useState } from 'react';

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
      className="w-full max-w-md rounded-card border border-ink-800 bg-ink-950 p-0 text-left shadow-card-hover backdrop:bg-ink-100/40"
    >
      <form onSubmit={handleSubmit} className="flex flex-col gap-3 p-6">
        <h2 id="googleLinkTitle" className="text-lg font-semibold text-ink-100">Nối tài khoản Google</h2>
        <p className="text-sm text-ink-400">
          <span className="font-semibold text-ink-200 break-all">{email}</span> đã có tài khoản. Nhập mật khẩu của tài khoản này để nối với Google. Từ lần sau bấm Google là vào thẳng.
        </p>
        <label htmlFor="googleLinkPassword" className="text-sm text-ink-300">Mật khẩu ScholarsGo</label>
        <input
          id="googleLinkPassword"
          type="password"
          autoComplete="current-password"
          autoFocus
          required
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          className="h-10 rounded-button border border-ink-700 bg-ink-950 px-3 text-sm text-ink-100 outline-none focus-visible:ring-2 focus-visible:ring-primary-400"
        />
        {errorMessage && <p role="alert" className="text-sm text-urgent-fg">{errorMessage}</p>}
        <div className="mt-2 flex gap-2">
          <button type="submit" disabled={isPending || !password} className="h-10 flex-1 rounded-button bg-primary-400 text-sm font-semibold text-ink-950 hover:bg-primary-300 disabled:cursor-not-allowed disabled:opacity-50">
            {isPending ? 'Đang nối…' : 'Nối và đăng nhập'}
          </button>
          <button type="button" onClick={onCancel} className="h-10 rounded-button border border-ink-700 px-4 text-sm text-ink-300 hover:bg-ink-900">
            Hủy
          </button>
        </div>
      </form>
    </dialog>
  );
}
