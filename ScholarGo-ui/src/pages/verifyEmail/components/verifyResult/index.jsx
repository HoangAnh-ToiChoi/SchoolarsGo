import { Link } from 'react-router-dom';
import { CheckCircleIcon, ExclamationTriangleIcon, SignalSlashIcon } from '@heroicons/react/24/outline';

import ResendVerification from '~/components/common/resendVerification';
import { Button } from '~/components/ui/button';
import { ROUTES } from '~/utils/routes';

// Kết quả xác minh: thành công (đi đăng nhập), link hỏng/hết hạn (gửi lại), lỗi mạng (thử lại).
export default function VerifyResult({ view, message, onRetry }) {
  if (view === 'success') {
    return (
      <div role="status" className="flex flex-col items-center gap-4 text-center">
        <span className="flex size-12 items-center justify-center rounded-pill bg-open-bg text-open-fg">
          <CheckCircleIcon className="size-6" aria-hidden="true" />
        </span>
        <h2 className="text-card-title text-heading">Email đã được xác minh</h2>
        <p className="text-ui text-fg-secondary">Tài khoản đã sẵn sàng. Đăng nhập để bắt đầu tìm học bổng.</p>
        <Button asChild className="w-full">
          <Link to={ROUTES.login}>Đăng nhập</Link>
        </Button>
      </div>
    );
  }

  if (view === 'networkError') {
    return (
      <div role="alert" className="flex flex-col items-center gap-4 text-center">
        <span className="flex size-12 items-center justify-center rounded-pill bg-soon-bg text-soon-fg">
          <SignalSlashIcon className="size-6" aria-hidden="true" />
        </span>
        <p className="text-ui text-fg-secondary">{message || 'Không kết nối được máy chủ.'}</p>
        <Button type="button" variant="outline" onClick={onRetry} className="w-full">
          Thử lại
        </Button>
      </div>
    );
  }

  return (
    <div role="alert" className="flex flex-col items-center gap-4 text-center">
      <span className="flex size-12 items-center justify-center rounded-pill bg-brand-50 text-danger-600">
        <ExclamationTriangleIcon className="size-6" aria-hidden="true" />
      </span>
      <h2 className="text-card-title text-heading">Đường dẫn xác minh không dùng được</h2>
      <p className="text-ui text-fg-secondary">
        {message || 'Đường dẫn không hợp lệ, đã dùng hoặc đã hết hạn.'} Nhập email để nhận đường dẫn mới.
      </p>
      <ResendVerification className="w-full text-left" />
    </div>
  );
}
