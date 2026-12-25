import { Link } from 'react-router-dom';
import { ExclamationTriangleIcon, SignalSlashIcon, SparklesIcon, UserCircleIcon } from '@heroicons/react/24/solid';

import { Button } from '~/components/ui/button';
import { Card } from '~/components/ui/card';
import { ROUTES } from '~/utils/routes';

// Trạng thái không có danh sách gợi ý; usesServerMessage: ưu tiên câu báo của server nếu có
const STATUS_CARDS = {
  incomplete_profile: {
    icon: UserCircleIcon,
    iconClass: 'bg-soon-bg text-soon-fg',
    title: 'Cần bổ sung thông tin hồ sơ',
    description: 'Hãy điền GPA, trình độ tiếng Anh, ngành học và quốc gia mục tiêu để nhận gợi ý phù hợp.',
    usesServerMessage: true,
  },
  offline: {
    role: 'status',
    icon: SignalSlashIcon,
    iconClass: 'bg-soon-bg text-soon-fg',
    title: 'Đang chờ kết nối mạng',
    description: 'Mất kết nối mạng nên chưa thể tải danh sách gợi ý. Kết quả sẽ tự động hiển thị khi có mạng trở lại.',
    canRetry: true,
  },
  error: {
    role: 'alert',
    icon: ExclamationTriangleIcon,
    iconClass: 'bg-urgent-bg text-urgent-fg',
    title: 'Không tải được danh sách gợi ý',
    description: 'Đã xảy ra lỗi khi kết nối máy chủ. Vui lòng thử lại.',
    usesServerMessage: true,
    canRetry: true,
  },
  empty: {
    icon: SparklesIcon,
    iconClass: 'bg-brand-50 text-brand-600',
    title: 'Chưa tìm được học bổng phù hợp',
    description: 'Hãy cập nhật thêm GPA, chứng chỉ tiếng Anh, ngành học hoặc quốc gia mục tiêu để mở rộng kết quả gợi ý.',
    canBrowse: true,
  },
};

export default function RecommendStatusCard({ status, error, onRetry }) {
  const card = STATUS_CARDS[status] ?? STATUS_CARDS.empty;
  const Icon = card.icon;
  const description = (card.usesServerMessage && error?.message) || card.description;

  return (
    <Card
      role={card.role}
      className={`flex flex-col items-center px-6 py-12 text-center${status === 'error' ? '' : ' border-dashed'}`}
    >
      <span className={`flex size-12 items-center justify-center rounded-full ${card.iconClass}`}>
        <Icon className="size-6" aria-hidden="true" />
      </span>
      <h2 className="mt-4 text-block-title text-heading">{card.title}</h2>
      <p className="mt-1 max-w-md text-ui text-fg-muted">{description}</p>

      {card.canRetry ? (
        <Button type="button" variant="outline" onClick={onRetry} className="mt-5">
          Thử lại
        </Button>
      ) : (
        <div className="mt-5 flex flex-wrap justify-center gap-2">
          <Button asChild>
            <Link to={ROUTES.profile}>Cập nhật hồ sơ</Link>
          </Button>
          {card.canBrowse && (
            <Button asChild variant="outline">
              <Link to={ROUTES.home}>Khám phá học bổng</Link>
            </Button>
          )}
        </div>
      )}
    </Card>
  );
}
