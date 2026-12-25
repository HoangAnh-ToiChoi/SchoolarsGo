import { Link } from 'react-router-dom';

import { Button } from '~/components/ui/button';
import { ROUTES } from '~/utils/routes';

// Trang 404 theo UI 2.0 (Khuôn A): tiêu đề nhấn Playfair đỏ + 2 nút viên thuốc (chính + viền).
export default function NotFoundPage() {
  return (
    <section className="mx-auto flex min-h-[65vh] max-w-xl flex-col items-center justify-center px-4 py-12 text-center">
      <p className="text-label font-semibold uppercase tracking-widest text-brand-600">404</p>
      <h1 className="mt-3 text-hero-title font-extrabold text-heading sm:text-landing-hero">
        Trang này đã{' '}
        <em className="font-display font-semibold italic text-brand-600">hết hạn nộp</em> rồi.
      </h1>
      <p className="mt-4 max-w-md text-ui-lg text-fg-muted">
        Đường dẫn bạn truy cập không tồn tại hoặc học bổng đã được chuyển sang địa chỉ khác.
      </p>
      <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
        <Button asChild>
          <Link to={ROUTES.home}>Về trang chủ</Link>
        </Button>
        <Button asChild variant="outline">
          <Link to={ROUTES.scholarships}>Tìm học bổng</Link>
        </Button>
      </div>
    </section>
  );
}
