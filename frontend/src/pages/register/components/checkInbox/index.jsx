import { Link } from 'react-router-dom';
import { MailCheck } from 'lucide-react';

import ResendVerification from '~/components/common/resendVerification';
import { ROUTES } from '~/utils/routes';

// Màn sau khi bấm "Tạo tài khoản": email mới hay đã có đều thấy y hệt (server không cho biết email nào đã đăng ký)
export default function CheckInbox({ email }) {
  return (
    <div role="status" className="flex flex-col items-center gap-4 text-center">
      <MailCheck className="h-10 w-10 text-primary-400" aria-hidden="true" />
      <h2 className="text-xl font-semibold text-ink-100">Kiểm tra hộp thư của bạn</h2>
      <p className="text-sm text-ink-400">
        Nếu <span className="font-semibold text-ink-200 break-all">{email}</span> chưa có tài khoản, chúng tôi đã gửi link xác minh tới địa chỉ này.
        Bấm link trong 24 giờ rồi đăng nhập. Không thấy mail thì xem thư mục Spam.
      </p>
      <ResendVerification email={email} className="w-full" />
      <Link to={ROUTES.login} className="text-sm font-semibold text-primary-400 hover:underline">
        Đã xác minh? Đăng nhập
      </Link>
    </div>
  );
}
