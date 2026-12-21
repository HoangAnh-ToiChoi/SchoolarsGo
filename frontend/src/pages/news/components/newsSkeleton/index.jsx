import { Skeleton } from '~/components/ui/skeleton';

// Khung chờ khớp bài nổi bật + lưới bài viết UI 2.0.
export default function NewsSkeleton() {
  return (
    <div role="status" className="flex flex-col gap-6">
      <span className="sr-only">Đang tải tin tức học bổng…</span>
      <Skeleton aria-hidden="true" className="h-64 w-full rounded-tile" />
      <div aria-hidden="true" className="grid grid-cols-[repeat(auto-fill,minmax(min(280px,100%),1fr))] gap-5">
        {Array.from({ length: 6 }, (_, i) => (
          <Skeleton key={i} className="h-72 rounded-tile" />
        ))}
      </div>
    </div>
  );
}
