import { Link } from 'react-router-dom';
import { CheckCircle2, AlertTriangle, WifiOff } from 'lucide-react';

import ResendVerification from '~/components/common/resendVerification';
import { ROUTES } from '~/utils/routes';

// Kết quả xác minh: thành công (đi đăng nhập), link hỏng / hết hạn (gửi lại), lỗi mạng (thử lại)
export default function VerifyResult({ view, message, onRetry }) {
  if (view === 'success') {
    return (
      <div role="status" className="flex flex-col items-center gap-4 text-center">
        <CheckCircle2 className="h-10 w-10 text-open-fg" aria-hidden="true" />
        <h2 className="text-xl font-semibold text-ink-100">Email đã được xác minh</h2>
        <p className="text-sm text-ink-400">Tài khoản đã sẵn sàng. Đăng nhập để bắt đầu tìm học bổng.</p>
        <Link to={ROUTES.login} className="h-10 w-full rounded-button bg-primary-400 px-4 text-sm font-semibold leading-10 text-ink-950 hover:bg-primary-300">
          Đăng nhập
        </Link>
      </div>
    );
  }

  if (view === 'networkError') {
    return (
      <div role="alert" className="flex flex-col items-center gap-4 text-center">
        <WifiOff className="h-10 w-10 text-soon-fg" aria-hidden="true" />
        <p className="text-sm text-ink-400">{message || 'Không kết nối được máy chủ.'}</p>
        <button type="button" onClick={onRetry} className="h-10 w-full rounded-button border border-primary-400 text-sm font-semibold text-primary-400 hover:bg-primary-400/10">
          Thử lại
        </button>
      </div>
    );
  }

  return (
    <div role="alert" className="flex flex-col items-center gap-4 text-center">
      <AlertTriangle className="h-10 w-10 text-urgent-fg" aria-hidden="true" />
      <h2 className="text-xl font-semibold text-ink-100">Link xác minh không dùng được</h2>
      <p className="text-sm text-ink-400">{message || 'Link không hợp lệ, đã dùng hoặc đã hết hạn.'} Nhập email để nhận link mới.</p>
      <ResendVerification className="w-full text-left" />
    </div>
  );
}
