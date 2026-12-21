import { Skeleton } from '~/components/ui/skeleton';

// Khung chờ cùng bố cục trang chi tiết UI 2.0 để tránh nhảy nội dung khi tải xong.
export default function DetailSkeleton({ notice }) {
  return (
    <div className="flex flex-col gap-6">
      <div aria-hidden="true" className="rounded-tile border border-line bg-surface p-5 shadow-tile sm:p-6">
        <Skeleton className="h-4 w-32" />
        <div className="mt-4 flex flex-wrap gap-2">
          <Skeleton className="h-6 w-20 rounded-pill" />
          <Skeleton className="h-6 w-24 rounded-pill" />
          <Skeleton className="h-chip w-32 rounded-pill" />
        </div>
        <Skeleton className="mt-4 h-9 w-2/3" />
        <Skeleton className="mt-2 h-5 w-1/3" />
        <div className="mt-5 grid grid-cols-[repeat(auto-fit,minmax(min(160px,100%),1fr))] gap-3">
          {Array.from({ length: 4 }, (_, i) => (
            <Skeleton key={i} className="h-20 rounded-inner" />
          ))}
        </div>
      </div>

      {notice && <div>{notice}</div>}

      <div aria-hidden="true" className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_340px]">
        <div className="flex flex-col gap-4 rounded-tile border border-line bg-surface p-6 shadow-tile">
          <Skeleton className="h-10 w-80 max-w-full" />
          <Skeleton className="h-5 w-40" />
          <Skeleton className="h-24 w-full" />
          <Skeleton className="h-5 w-40" />
          <Skeleton className="h-24 w-full" />
        </div>
        <div className="flex flex-col gap-4">
          <Skeleton className="h-56 rounded-tile" />
          <Skeleton className="h-44 rounded-tile" />
        </div>
      </div>
    </div>
  );
}
