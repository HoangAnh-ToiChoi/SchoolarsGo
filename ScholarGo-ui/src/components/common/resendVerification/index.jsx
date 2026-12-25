import { useEffect, useId, useState } from 'react';

import { Button } from '~/components/ui/button';
import { useResendVerification } from '~/hooks/useAuth';
import { cn } from '~/utils/cn';

const RESEND_COOLDOWN_SECONDS = 45;

// Nút "Gửi lại email xác minh" dùng ở trang đăng ký, đăng nhập, xác minh email.
// Sau mỗi lần gửi thành công đếm ngược 45 giây theo UI 2.0 để tránh gửi trùng liên tục.
export default function ResendVerification({ email = '', className }) {
  const inputId = useId();
  const [typedEmail, setTypedEmail] = useState('');
  const [cooldown, setCooldown] = useState(0);
  const { mutate, isPending } = useResendVerification();
  const target = email || typedEmail;

  useEffect(() => {
    if (cooldown <= 0) return undefined;
    const timer = setInterval(() => {
      setCooldown((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => clearInterval(timer);
  }, [cooldown]);

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!target || cooldown > 0) return;
    mutate(target, {
      onSuccess: () => setCooldown(RESEND_COOLDOWN_SECONDS),
    });
  };

  let buttonLabel = 'Gửi lại email xác minh';
  if (isPending) buttonLabel = 'Đang gửi…';
  else if (cooldown > 0) buttonLabel = `Gửi lại email (sau ${cooldown} giây)`;

  return (
    <form onSubmit={handleSubmit} className={cn('flex flex-col gap-2.5', className)}>
      {!email && (
        <div className="flex flex-col gap-1.5">
          <label htmlFor={inputId} className="text-ui font-semibold text-heading">
            Email đã đăng ký
          </label>
          <input
            id={inputId}
            type="email"
            required
            value={typedEmail}
            onChange={(e) => setTypedEmail(e.target.value)}
            placeholder="ban@email.com"
            className="h-control rounded-inner border border-line bg-surface px-3.5 text-ui text-heading outline-none transition-[border-color,box-shadow] focus:border-brand-600 focus:ring-2 focus:ring-brand-600/15"
          />
        </div>
      )}
      <Button type="submit" variant="outline" disabled={isPending || !target || cooldown > 0} className="w-full">
        {buttonLabel}
      </Button>
    </form>
  );
}
