import { useMemo, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Mail, Lock } from 'lucide-react';
import { motion } from 'framer-motion';

import { useLogin } from '~/hooks/useAuth';
import { Input } from '~/components/legacy';
import GoogleSignInButton from '~/components/common/googleSignInButton';
import { cn } from '~/utils/cn';
import { ROUTES } from '~/utils/routes';
import LoginNotice from './components/loginNotice';
import { getLoginNotice } from './helpers';
import { LOGIN_REASON_MESSAGES } from './constants';
import { useRetryCountdown } from './hooks';

const LoginPage = () => {
  const [form, setForm] = useState({ email: '', password: '' });
  const { mutate, isPending, error } = useLogin();
  const location = useLocation();

  // Lỗi hiện ngay trên form (sai, sắp bị khóa, đang khóa, bị block); đang khóa tạm thì nút đăng nhập tắt tới khi hết giờ
  const notice = useMemo(() => getLoginNotice(error), [error]);
  const remainingSeconds = useRetryCountdown(notice?.retryAfterSeconds ?? 0, notice);
  const lockedOut = notice?.kind === 'locked' && remainingSeconds > 0;

  const reason = new URLSearchParams(location.search).get('reason');
  const reasonMessage = LOGIN_REASON_MESSAGES[reason];

  const handleSubmit = (e) => {
    e.preventDefault();
    mutate(form);
  };

  return (
    <motion.div className="min-h-screen bg-ink-950 flex items-center justify-center px-4 py-16" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.3 }}>
      <div className="w-full max-w-md">
        <div className="text-center mb-8">
          <h1 className="text-3xl font-bold text-ink-100 mb-2">Đăng nhập</h1>
          <p className="text-ink-400">Chào mừng bạn quay trở lại ScholarsGo</p>
        </div>

        <div className="bg-ink-900 border border-ink-800 rounded-card p-8">
          {reasonMessage && !notice && <p role="status" className="mb-5 rounded-lg border border-warning-700 bg-warning-900/30 p-3 text-sm text-warning-200">{reasonMessage}</p>}
          <LoginNotice notice={notice} remainingSeconds={remainingSeconds} email={form.email} />
          <form onSubmit={handleSubmit} className="space-y-5">
            <Input
              label="Email"
              icon={Mail}
              type="email"
              value={form.email}
              onChange={(e) => setForm({ ...form, email: e.target.value })}
              placeholder="your@email.com"
              required
            />
            <div>
              <Input
                label="Mật khẩu"
                icon={Lock}
                type="password"
                value={form.password}
                onChange={(e) => setForm({ ...form, password: e.target.value })}
                placeholder="••••••••"
                required
              />
              <div className="mt-1.5 text-right">
                <Link to={ROUTES.forgotPassword} className="text-xs text-ink-500 hover:text-primary-400 transition-colors">
                  Quên mật khẩu?
                </Link>
              </div>
            </div>

            <button
              type="submit"
              disabled={isPending || lockedOut}
              className={cn(
                'w-full py-3 px-6 rounded-button font-semibold transition-colors mt-2',
                'bg-primary-400 text-ink-950 hover:bg-primary-300 hover:shadow-glow',
                'disabled:opacity-50 disabled:cursor-not-allowed flex justify-center items-center gap-2'
              )}
            >
              {isPending ? (
                <>
                  <div className="w-4 h-4 border-2 border-ink-950/30 border-t-ink-950 rounded-full animate-spin" />
                  Đang xử lý...
                </>
              ) : 'Đăng nhập'}
            </button>
          </form>

          <GoogleSignInButton />

          <p className="text-center text-ink-400 text-sm mt-6">
            Chưa có tài khoản?{' '}
            <Link to={ROUTES.register} className="text-primary-400 hover:text-primary-400 font-semibold transition-colors">
              Đăng ký ngay
            </Link>
          </p>
        </div>
      </div>
    </motion.div>
  );
};

export default LoginPage;
