import { Skeleton } from '~/components/ui/skeleton';

// Khung chờ khi đang hỏi trạng thái trợ lý: cùng bố cục với trang thật để không nhảy
export default function ChatSkeleton({ notice }) {
  return (
    <div role="status" aria-label="Đang tải trợ lý" className="flex min-w-0 flex-col gap-4">
      {notice}
      <div className="grid h-chat min-h-96 grid-cols-1 gap-4 md:h-chat-md lg:grid-cols-[18rem_minmax(0,1fr)]">
        <div className="hidden flex-col gap-3 rounded-tile border border-line bg-surface p-4 lg:flex">
          <Skeleton className="h-control w-full rounded-pill" />
          {Array.from({ length: 5 }, (_, i) => (
            <Skeleton key={i} className="h-12 w-full rounded-control" />
          ))}
        </div>
        <div className="flex flex-col gap-4 rounded-tile border border-line bg-surface p-4">
          <Skeleton className="h-6 w-48" />
          <Skeleton className="h-16 w-3/4 rounded-tile" />
          <Skeleton className="ml-auto h-10 w-1/2 rounded-tile" />
          <Skeleton className="h-24 w-4/5 rounded-tile" />
          <Skeleton className="mt-auto h-control w-full rounded-pill" />
        </div>
      </div>
    </div>
  );
}
