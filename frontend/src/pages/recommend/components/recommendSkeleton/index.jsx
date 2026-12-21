import { Skeleton } from '~/components/ui/skeleton';
import { RECOMMEND_SKELETON_COUNT } from '~/pages/recommend/constants';

// Khung chờ dạng danh sách dọc khớp kích thước RecommendCard UI 2.0 để tránh nhảy bố cục.
export default function RecommendSkeleton() {
  return (
    <div role="status" className="flex flex-col gap-4">
      <span className="sr-only">Đang tải danh sách học bổng gợi ý…</span>
      {Array.from({ length: RECOMMEND_SKELETON_COUNT }, (_, i) => (
        <div
          key={i}
          aria-hidden="true"
          className="flex flex-col gap-4 rounded-tile border border-line bg-surface p-5 shadow-tile sm:flex-row sm:items-start sm:gap-5"
        >
          <Skeleton className="size-16 shrink-0 rounded-pill" />
          <div className="flex min-w-0 flex-1 flex-col gap-3">
            <div className="flex flex-wrap gap-2">
              <Skeleton className="h-6 w-20 rounded-pill" />
              <Skeleton className="h-chip w-32 rounded-pill" />
            </div>
            <Skeleton className="h-6 w-3/4" />
            <Skeleton className="h-4 w-1/2" />
            <Skeleton className="h-4 w-5/6" />
          </div>
          <Skeleton className="h-control w-32 shrink-0 rounded-pill" />
        </div>
      ))}
    </div>
  );
}
