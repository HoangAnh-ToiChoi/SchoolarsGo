import { formatNumber } from '~/utils/format';

// recharts tự truyền active, payload, label. Chữ là React text nên tên nước / trạng thái lạ cũng không chạy được HTML
export default function ChartTooltip({ active, payload, label, labelPrefix = '' }) {
  if (!active || !payload?.length) return null;

  return (
    <div className="rounded-inner border border-line bg-surface px-3 py-2 text-label shadow-menu">
      <p className="font-semibold text-heading">{labelPrefix}{label}</p>
      {payload.map(({ dataKey, name, value, color }) => (
        <p key={dataKey} className="mt-1 flex items-center gap-2 text-fg-secondary">
          <span className="size-2 rounded-full" style={{ backgroundColor: color }} />
          {name}: <span className="font-semibold text-heading">{formatNumber(value)}</span>
        </p>
      ))}
    </div>
  );
}
