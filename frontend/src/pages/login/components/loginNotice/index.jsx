import { Link } from 'react-router-dom';

import { cn } from '~/utils/cn';
import { ROUTES } from '~/utils/routes';
import ResendVerification from '~/components/common/resendVerification';
import { formatRetryAfter } from '~/pages/login/helpers';

const TONE_CLASS = {
  warning: 'border-warning-700 bg-warning-900/30 text-warning-200',
  locked: 'border-warning-700 bg-warning-900/30 text-warning-200',
  unverified: 'border-warning-700 bg-warning-900/30 text-warning-200',
  blocked: 'border-urgent-line bg-urgent-bg text-urgent-fg',
  error: 'border-urgent-line bg-urgent-bg text-urgent-fg',
};

// Thông báo lỗi đăng nhập: sai thường, sắp bị khóa (cảnh báo), đang khóa tạm (đếm ngược), bị block hẳn (link Quên mật khẩu)
export default function LoginNotice({ notice, remainingSeconds, email }) {
  if (!notice) return null;

  const { kind, message } = notice;
  const waiting = kind === 'locked' && remainingSeconds > 0;

  return (
    <div role="alert" className={cn('mb-5 rounded-lg border p-3 text-sm', TONE_CLASS[kind])}>
      <p>{message}</p>
      {kind === 'locked' && (
        <p className="mt-1 font-semibold">
          {waiting ? `Có thể thử lại sau ${formatRetryAfter(remainingSeconds)}` : 'Bạn có thể thử lại bây giờ.'}
        </p>
      )}
      {kind === 'unverified' && <ResendVerification email={email} className="mt-3" />}
      {kind === 'blocked' && (
        <Link to={ROUTES.forgotPassword} className="mt-1 inline-block font-semibold underline">
          Quên mật khẩu? Đặt lại để mở khóa
        </Link>
      )}
    </div>
  );
}
