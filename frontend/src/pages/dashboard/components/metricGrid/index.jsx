import { METRICS } from '~/pages/dashboard/constants';

// 4 ô số UI 2.0 trên Tổng quan: ô "Sắp tới hạn (7 ngày)" dùng nền mực #1D1D1F chữ trắng.
export default function MetricGrid({ stats }) {
  return (
    <section aria-label="Thống kê nhanh">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {METRICS.map(({ id, label, key, note, dark }) => (
          <div
            key={id}
            className={`rounded-tile border p-5 shadow-tile ${
              dark
                ? 'border-heading bg-heading text-white'
                : 'border-line bg-surface text-heading'
            }`}
          >
            <p className={`text-label font-semibold ${dark ? 'text-white/75' : 'text-fg-muted'}`}>
              {label}
            </p>
            <p className={`mt-2 text-hero-title font-extrabold leading-none ${dark ? 'text-white' : 'text-heading'}`}>
              {stats[key] ?? 0}
            </p>
            <p className={`mt-2.5 text-label ${dark ? 'text-white/70' : 'text-fg-muted'}`}>
              {note}
            </p>
          </div>
        ))}
      </div>
    </section>
  );
}
