import { Card } from '~/components/ui/card';
import { Skeleton } from '~/components/ui/skeleton';
import { RECOMMEND_SKELETON_COUNT } from '~/pages/recommend/constants';

// Khung chờ 2 cột khớp kích thước RecommendCard để trang không bị nhảy khi dữ liệu về
export default function RecommendSkeleton() {
  return (
    <div role="status" className="grid grid-cols-[repeat(auto-fill,minmax(min(360px,100%),1fr))] gap-4">
      <span className="sr-only">Đang tải danh sách học bổng gợi ý…</span>
      {Array.from({ length: RECOMMEND_SKELETON_COUNT }, (_, i) => (
        <Card key={i} className="flex flex-col gap-4 p-5" aria-hidden="true">
          <div className="flex items-center gap-2">
            <Skeleton className="h-6 w-36" />
            <Skeleton className="h-6 w-16" />
            <Skeleton className="ml-auto size-8" />
          </div>
          <Skeleton className="h-5 w-3/4" />
          <Skeleton className="h-4 w-1/2" />
          <Skeleton className="h-14 w-full rounded-inner" />
          <Skeleton className="h-2 w-full rounded-full" />
          <Skeleton className="h-16 w-full rounded-inner" />
        </Card>
      ))}
    </div>
  );
}
