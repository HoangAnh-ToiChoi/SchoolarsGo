import { useState } from 'react';

import { useResendVerification } from '~/hooks/useAuth';
import { cn } from '~/utils/cn';

// Nút "Gửi lại mail xác minh" dùng ở trang đăng ký, đăng nhập, xác minh email.
// Biết email (vừa đăng ký / vừa đăng nhập) thì chỉ hiện nút; chưa biết thì hiện thêm ô nhập email.
export default function ResendVerification({ email = '', className }) {
  const [typedEmail, setTypedEmail] = useState('');
  const { mutate, isPending, isSuccess } = useResendVerification();
  const target = email || typedEmail;

  const handleSubmit = (e) => {
    e.preventDefault();
    if (target) mutate(target);
  };

  return (
    <form onSubmit={handleSubmit} className={cn('flex flex-col gap-2', className)}>
      {!email && (
        <>
          <label htmlFor="resendEmail" className="text-sm text-ink-300">Email đã đăng ký</label>
          <input
            id="resendEmail"
            type="email"
            required
            value={typedEmail}
            onChange={(e) => setTypedEmail(e.target.value)}
            placeholder="your@email.com"
            className="h-10 rounded-button border border-ink-700 bg-ink-950 px-3 text-sm text-ink-100 outline-none focus-visible:ring-2 focus-visible:ring-primary-400"
          />
        </>
      )}
      <button
        type="submit"
        disabled={isPending || !target}
        className="h-10 rounded-button border border-primary-400 px-4 text-sm font-semibold text-primary-400 transition-colors hover:bg-primary-400/10 disabled:cursor-not-allowed disabled:opacity-50"
      >
        {isPending ? 'Đang gửi…' : isSuccess ? 'Gửi lại lần nữa' : 'Gửi lại mail xác minh'}
      </button>
    </form>
  );
}
