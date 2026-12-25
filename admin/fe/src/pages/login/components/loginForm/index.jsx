import { useState } from 'react';

import SlowLoading from '~/components/slowLoading';
import { Button } from '~/components/ui/button';
import { useLogin } from '~/hooks/useSession';
import { useSlowLoading } from '~/hooks/useSlowLoading';
import { AUTH_SLOW_MS } from '~/utils/constants';

const INPUT_CLASS =
  'h-control w-full rounded-inner border border-line-strong bg-surface px-3.5 text-ui text-heading transition-colors focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-ring/20';
const LABEL_CLASS = 'mb-1.5 block text-ui font-semibold text-heading';

export default function LoginForm() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const login = useLogin();
  const isSlow = useSlowLoading(login.isPending, AUTH_SLOW_MS);

  const handleSubmit = (event) => {
    event.preventDefault();
    login.mutate({ email, password });
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      {login.error && (
        <p role="alert" className="rounded-inner border border-urgent-line bg-urgent-bg px-4 py-3 text-ui text-urgent-fg">{login.error.message}</p>
      )}
      <div>
        <label htmlFor="email" className={LABEL_CLASS}>Email</label>
        <input id="email" type="email" required autoComplete="username" value={email} onChange={(event) => setEmail(event.target.value)} className={INPUT_CLASS} />
      </div>
      <div>
        <label htmlFor="password" className={LABEL_CLASS}>Mật khẩu</label>
        <input id="password" type="password" required maxLength={128} autoComplete="current-password" value={password} onChange={(event) => setPassword(event.target.value)} className={INPUT_CLASS} />
      </div>
      <Button type="submit" loading={login.isPending} className="w-full">
        {login.isPending ? 'Đang đăng nhập…' : 'Đăng nhập'}
      </Button>
      {isSlow && <SlowLoading message="Máy chủ đang khởi động hoặc phản hồi chậm, vui lòng đợi thêm chút…" />}
    </form>
  );
}
