import { Link } from 'react-router-dom';
import { useDispatch, useSelector } from 'react-redux';
import { ArrowsRightLeftIcon, XMarkIcon } from '@heroicons/react/20/solid';

import { Button } from '~/components/ui/button';
import { compareCleared, compareRemoved, MAX_COMPARE, selectCompareItems } from '~/store/slices/comparisonSlice';
import { ROUTES } from '~/utils/routes';

// Thanh so sánh nổi đáy chuẩn UI 2.0: chọn tối đa 3 học bổng, tự nâng trên thanh tab đáy mobile
export default function ComparisonBar() {
  const items = useSelector(selectCompareItems);
  const dispatch = useDispatch();

  if (items.length === 0) return null;

  const compareHref = `${ROUTES.compare}?ids=${items.map((s) => encodeURIComponent(s.id)).join(',')}`;

  return (
    <aside
      aria-label="Khay so sánh học bổng"
      className="fixed bottom-tabbar left-0 right-0 z-40 border-t border-line bg-surface/95 shadow-menu backdrop-blur-md md:bottom-0"
    >
      <div className="mx-auto flex max-w-app flex-wrap items-center gap-3 px-4 py-3 sm:flex-nowrap sm:px-6">
        <div className="flex items-center gap-2 text-ui font-semibold text-heading shrink-0">
          <ArrowsRightLeftIcon className="size-4 text-fg-secondary" aria-hidden="true" />
          <span>Đã chọn {items.length} / {MAX_COMPARE} để so sánh</span>
        </div>

        <div className="flex min-w-0 flex-1 items-center gap-2 overflow-x-auto py-0.5">
          {items.map((s) => (
            <div
              key={s.id}
              className="flex shrink-0 items-center gap-1.5 rounded-pill border border-line bg-canvas px-3 py-1"
            >
              <span className="max-w-36 truncate text-label font-medium text-heading">{s.title}</span>
              <button
                type="button"
                onClick={() => dispatch(compareRemoved(s.id))}
                aria-label={`Bỏ ${s.title} khỏi so sánh`}
                className="flex size-5 items-center justify-center rounded-pill text-fg-muted transition-colors hover:bg-hover hover:text-heading focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40"
              >
                <XMarkIcon className="size-3.5" aria-hidden="true" />
              </button>
            </div>
          ))}
        </div>

        <div className="flex shrink-0 items-center gap-2">
          {items.length >= 2 ? (
            <Button asChild size="sm">
              <Link to={compareHref}>So sánh ngay</Link>
            </Button>
          ) : (
            <Button asChild size="sm" variant="outline">
              <Link to={ROUTES.scholarships}>Thêm học bổng →</Link>
            </Button>
          )}
          <Button type="button" size="sm" variant="ghost" onClick={() => dispatch(compareCleared())}>
            Xóa tất cả
          </Button>
        </div>
      </div>
    </aside>
  );
}
