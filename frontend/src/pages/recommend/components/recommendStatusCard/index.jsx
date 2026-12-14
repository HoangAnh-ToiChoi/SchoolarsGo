import { Link } from 'react-router-dom';
import { ExclamationTriangleIcon, SignalSlashIcon, SparklesIcon, UserCircleIcon } from '@heroicons/react/24/solid';

import { Button } from '~/components/ui/button';
import { Card } from '~/components/ui/card';
import { ROUTES } from '~/utils/routes';

export default function RecommendStatusCard({ status, error, onRetry }) {
  if (status === 'incomplete_profile') {
    return (
      <Card className="flex flex-col items-center border-dashed px-6 py-12 text-center">
        <span className="flex size-12 items-center justify-center rounded-full bg-soon-bg text-soon-fg">
          <UserCircleIcon className="size-6" aria-hidden="true" />
        </span>
        <h2 className="mt-4 text-block-title text-heading">Cần bổ sung thông tin hồ sơ</h2>
        <p className="mt-1 max-w-md text-ui text-fg-muted">
          {error?.message || 'Hãy điền GPA, trình độ tiếng Anh, ngành học và quốc gia mục tiêu để nhận gợi ý phù hợp.'}
        </p>
        <Button asChild className="mt-5">
          <Link to={ROUTES.profile}>Cập nhật hồ sơ</Link>
        </Button>
      </Card>
    );
  }

  if (status === 'offline') {
    return (
      <Card role="status" className="flex flex-col items-center border-dashed px-6 py-12 text-center">
        <span className="flex size-12 items-center justify-center rounded-full bg-soon-bg text-soon-fg">
          <SignalSlashIcon className="size-6" aria-hidden="true" />
        </span>
        <h2 className="mt-4 text-block-title text-heading">Đang chờ kết nối mạng</h2>
        <p className="mt-1 max-w-md text-ui text-fg-muted">
          Mất kết nối mạng nên chưa thể tải danh sách gợi ý. Kết quả sẽ tự động hiển thị khi có mạng trở lại.
        </p>
        <Button type="button" variant="outline" onClick={onRetry} className="mt-5">
          Thử lại
        </Button>
      </Card>
    );
  }

  if (status === 'error') {
    return (
      <Card role="alert" className="flex flex-col items-center px-6 py-12 text-center">
        <span className="flex size-12 items-center justify-center rounded-full bg-urgent-bg text-urgent-fg">
          <ExclamationTriangleIcon className="size-6" aria-hidden="true" />
        </span>
        <h2 className="mt-4 text-block-title text-heading">Không tải được danh sách gợi ý</h2>
        <p className="mt-1 max-w-md text-ui text-fg-muted">
          {error?.message || 'Đã xảy ra lỗi khi kết nối máy chủ. Vui lòng thử lại.'}
        </p>
        <Button type="button" variant="outline" onClick={onRetry} className="mt-5">
          Thử lại
        </Button>
      </Card>
    );
  }

  return (
    <Card className="flex flex-col items-center border-dashed px-6 py-12 text-center">
      <span className="flex size-12 items-center justify-center rounded-full bg-brand-50 text-brand-600">
        <SparklesIcon className="size-6" aria-hidden="true" />
      </span>
      <h2 className="mt-4 text-block-title text-heading">Chưa tìm được học bổng phù hợp</h2>
      <p className="mt-1 max-w-md text-ui text-fg-muted">
        Hãy cập nhật thêm GPA, chứng chỉ tiếng Anh, ngành học hoặc quốc gia mục tiêu để mở rộng kết quả gợi ý.
      </p>
      <div className="mt-5 flex flex-wrap justify-center gap-2">
        <Button asChild>
          <Link to={ROUTES.profile}>Cập nhật hồ sơ</Link>
        </Button>
        <Button asChild variant="outline">
          <Link to={ROUTES.home}>Khám phá học bổng</Link>
        </Button>
      </div>
    </Card>
  );
}
