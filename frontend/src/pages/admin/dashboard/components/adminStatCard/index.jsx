import { Skeleton } from '~/components/ui/skeleton';

// Ô thống kê quản trị UI 2.0: nền trắng viền mảnh, hoặc ô nhấn nền mực #1D1D1F chữ trắng
export default function AdminStatCard({ label, value, note, accent = false }) {
  return (
    <div
      className={`rounded-tile border p-5 shadow-tile ${
        accent
          ? 'border-heading bg-heading text-white'
          : 'border-line bg-surface text-fg'
      }`}
    >
      <p className={`text-label font-semibold uppercase tracking-wider ${accent ? 'text-white/70' : 'text-fg-muted'}`}>
        {label}
      </p>
      <p className={`mt-2 text-display-sm font-extrabold ${accent ? 'text-white' : 'text-heading'}`}>
        {value}
      </p>
      <p className={`mt-1.5 text-label ${accent ? 'text-white/75' : 'text-fg-muted'}`}>
        {note}
      </p>
    </div>
  );
}

export function AdminStatCardSkeleton() {
  return (
    <div role="status" className="rounded-tile border border-line bg-surface p-5 shadow-tile">
      <span className="sr-only">Đang tải số liệu quản trị</span>
      <Skeleton className="h-3.5 w-24" />
      <Skeleton className="mt-3 h-8 w-20" />
      <Skeleton className="mt-2 h-3.5 w-36" />
    </div>
  );
}
