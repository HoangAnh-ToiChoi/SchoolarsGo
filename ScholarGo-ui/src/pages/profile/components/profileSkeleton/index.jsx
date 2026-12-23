import { Skeleton } from '~/components/ui/skeleton';

// Khung chờ 2 cột khớp bố cục trang Hồ sơ UI 2.0 (desktop 2 cột, mobile xếp dọc).
export default function ProfileSkeleton() {
  return (
    <div role="status" className="grid items-start gap-6 md:grid-cols-[260px_minmax(0,1fr)]">
      <span className="sr-only">Đang tải dữ liệu hồ sơ…</span>
      <div aria-hidden="true" className="space-y-3 rounded-tile border border-line bg-surface p-5 shadow-tile">
        <div className="flex items-center gap-3">
          <Skeleton className="size-11 rounded-pill" />
          <div className="flex-1 space-y-2">
            <Skeleton className="h-4 w-28" />
            <Skeleton className="h-3 w-16" />
          </div>
        </div>
        <Skeleton className="h-1.5 w-full rounded-pill" />
        <Skeleton className="h-control w-full rounded-inner" />
        <Skeleton className="h-control w-full rounded-inner" />
        <Skeleton className="h-control w-full rounded-inner" />
        <Skeleton className="h-control w-full rounded-inner" />
      </div>

      <div aria-hidden="true" className="space-y-5 rounded-tile border border-line bg-surface p-6 shadow-tile">
        <Skeleton className="h-6 w-44" />
        <Skeleton className="h-16 w-full rounded-inner" />
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <Skeleton className="h-control w-full rounded-inner" />
          <Skeleton className="h-control w-full rounded-inner" />
          <Skeleton className="h-control w-full rounded-inner" />
          <Skeleton className="h-control w-full rounded-inner" />
        </div>
      </div>
    </div>
  );
}
