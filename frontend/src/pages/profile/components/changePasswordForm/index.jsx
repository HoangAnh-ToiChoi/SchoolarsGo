import { useState } from 'react';

import { Button } from '~/components/ui/button';
import { cn } from '~/utils/cn';
import { CONTROL_CLASS } from '~/pages/profile/constants';
import { validateNewPassword } from '~/pages/profile/helpers';
import { useChangePassword } from '~/pages/profile/hooks';

const EMPTY_FORM = { current: '', next: '', confirm: '' };
const FIELDS = [
  { key: 'current', label: 'Mật khẩu hiện tại', autoComplete: 'current-password' },
  { key: 'next', label: 'Mật khẩu mới', autoComplete: 'new-password' },
  { key: 'confirm', label: 'Nhập lại mật khẩu mới', autoComplete: 'new-password' },
];
const WRONG_CURRENT_CODE = 'WRONG_CURRENT_PASSWORD';

export default function ChangePasswordForm() {
  const [form, setForm] = useState(EMPTY_FORM);
  const [errors, setErrors] = useState({});
  const { mutate, isPending, error, reset } = useChangePassword();

  // Sai mật khẩu cũ hiện ngay dưới ô đó; lỗi khác (mất mạng, server) hiện chung kèm nút thử lại
  const wrongCurrent = error?.code === WRONG_CURRENT_CODE ? error.message : '';
  const generalError = error && !wrongCurrent ? error.message : '';

  const handleChange = (key, value) => {
    setForm({ ...form, [key]: value });
    if (error) reset();
  };

  const handleSubmit = event => {
    event.preventDefault();
    const found = validateNewPassword(form);
    setErrors(found);
    if (Object.keys(found).length > 0) return;

    mutate(form, { onSuccess: () => setForm(EMPTY_FORM) });
  };

  return (
    <section className="mb-6 rounded-card border border-line bg-surface p-6 sm:p-8">
      <h2 className="mb-2 border-b border-line pb-3 text-lg font-semibold text-fg">Đổi mật khẩu</h2>
      <p className="mb-5 text-sm text-fg-muted">Đổi xong, các thiết bị khác sẽ bị đăng xuất, thiết bị này vẫn dùng tiếp.</p>
      <form onSubmit={handleSubmit} noValidate className="grid gap-4 sm:max-w-sm">
        {FIELDS.map(field => {
          const message = errors[field.key] || (field.key === 'current' ? wrongCurrent : '');
          return (
            <div key={field.key} className="flex flex-col gap-1.5">
              <label htmlFor={`password-${field.key}`} className="text-xs font-semibold text-fg-soft">{field.label}</label>
              <input
                id={`password-${field.key}`}
                type="password"
                autoComplete={field.autoComplete}
                value={form[field.key]}
                onChange={event => handleChange(field.key, event.target.value)}
                disabled={isPending}
                aria-invalid={Boolean(message)}
                className={cn(CONTROL_CLASS, message && 'border-urgent-line focus:border-urgent-fg focus:ring-urgent-fg/20')}
              />
              {message && <p role="alert" className="text-xs text-urgent-fg">{message}</p>}
            </div>
          );
        })}
        {generalError && <p role="alert" className="text-sm text-urgent-fg">{generalError}</p>}
        <Button type="submit" disabled={isPending} className="w-fit">
          {isPending ? 'Đang đổi…' : generalError ? 'Thử lại' : 'Đổi mật khẩu'}
        </Button>
      </form>
    </section>
  );
}
