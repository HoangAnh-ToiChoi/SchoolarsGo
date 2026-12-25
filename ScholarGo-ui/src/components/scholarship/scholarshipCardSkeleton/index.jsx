import { Card } from '~/components/ui/card';
import { Skeleton } from '~/components/ui/skeleton';

// Khung chờ khớp kích thước và bố cục ScholarshipCard UI 2.0 để tránh nhảy bố cục khi tải xong
export default function ScholarshipCardSkeleton() {
  return (
    <Card className="flex flex-col p-5" aria-hidden="true">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Skeleton className="h-6 w-20 rounded-pill" />
          <Skeleton className="h-4 w-16 rounded-pill" />
        </div>
        <Skeleton className="size-9 rounded-pill" />
      </div>
      <div className="mt-4 space-y-2">
        <Skeleton className="h-5 w-4/5" />
        <Skeleton className="h-4 w-3/5" />
      </div>
      <div className="mt-6 flex items-center justify-between gap-2 border-t border-line-soft pt-3.5">
        <Skeleton className="h-chip w-32 rounded-pill" />
        <Skeleton className="h-4 w-24 rounded-pill" />
      </div>
    </Card>
  );
}
