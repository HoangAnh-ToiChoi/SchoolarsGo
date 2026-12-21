import { Link } from 'react-router-dom';
import { EnvelopeIcon } from '@heroicons/react/24/outline';

import ResendVerification from '~/components/common/resendVerification';
import { ROUTES } from '~/utils/routes';

// Màn sau khi bấm "Tạo tài khoản": email mới hay đã có đều thấy y hệt (server không tiết lộ email đã đăng ký).
export default function CheckInbox({ email }) {
  return (
    <div role="status" className="rounded-tile border border-line bg-canvas p-6 text-center">
      <span className="mx-auto flex size-12 items-center justify-center rounded-pill bg-open-bg text-open-fg">
        <EnvelopeIcon className="size-6" aria-hidden="true" />
      </span>
      <p className="mt-4 text-ui text-fg-secondary">
        Nếu <span className="break-all font-semibold text-heading">{email}</span> chưa có tài khoản, chúng tôi đã gửi
        đường dẫn xác minh tới địa chỉ này. Mở email và bấm đường dẫn trong 24 giờ (kiểm tra thêm thư mục Spam nếu chưa thấy).
      </p>
      <ResendVerification email={email} className="mt-5" />
      <p className="mt-4 text-ui text-fg-muted">
        Đã xác minh xong?{' '}
        <Link to={ROUTES.login} className="font-semibold text-brand-600 hover:text-brand-700">
          Đăng nhập
        </Link>
      </p>
    </div>
  );
}
