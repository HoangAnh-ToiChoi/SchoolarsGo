import { Link } from 'react-router-dom';
import { ExclamationCircleIcon, ExclamationTriangleIcon } from '@heroicons/react/20/solid';

import { ROUTES } from '~/utils/routes';
import ResendVerification from '~/components/common/resendVerification';
import { formatRetryAfter } from '~/pages/login/helpers';

const NOTICE_STYLES = {
  warning: 'border-soon-line bg-soon-bg text-soon-fg',
  locked: 'border-soon-line bg-soon-bg text-soon-fg',
  unverified: 'border-soon-line bg-soon-bg text-soon-fg',
  blocked: 'border-urgent-line bg-brand-50 text-danger-600',
  error: 'border-urgent-line bg-brand-50 text-danger-600',
};

// Thông báo lỗi đăng nhập: luôn đi kèm icon + chữ rõ nghĩa (Nguyên tắc 6 UI 2.0).
export default function LoginNotice({ notice, remainingSeconds, email }) {
  if (!notice) return null;

  const { kind, message } = notice;
  const waiting = kind === 'locked' && remainingSeconds > 0;
  const isDanger = kind === 'blocked' || kind === 'error';
  const Icon = isDanger ? ExclamationCircleIcon : ExclamationTriangleIcon;

  return (
    <div role="alert" className={`mb-5 rounded-inner border p-3.5 text-ui ${NOTICE_STYLES[kind] ?? NOTICE_STYLES.error}`}>
      <div className="flex items-start gap-2.5">
        <Icon className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
        <div className="min-w-0 flex-1">
          <p className="font-medium">{message}</p>
          {kind === 'locked' && (
            <p className="mt-1 font-semibold">
              {waiting ? `Có thể thử lại sau ${formatRetryAfter(remainingSeconds)}` : 'Bạn có thể thử lại bây giờ.'}
            </p>
          )}
          {kind === 'blocked' && (
            <Link to={ROUTES.forgotPassword} className="mt-1.5 inline-block font-semibold underline">
              Quên mật khẩu? Đặt lại để mở khóa
            </Link>
          )}
        </div>
      </div>
      {kind === 'unverified' && <ResendVerification email={email} className="mt-3" />}
    </div>
  );
}
