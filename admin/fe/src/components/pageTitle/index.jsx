import { formatNumber } from '~/utils/format';

export default function PageTitle({ title, description, total, unit, children }) {
  const count = total > 0 ? `${formatNumber(total)} ${unit}` : null;

  return (
    <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
      <div>
        <h1 className="text-page-title text-heading">{title}</h1>
        <p className="mt-1 text-ui text-fg-muted">{[count, description].filter(Boolean).join(' · ')}</p>
      </div>
      {children}
    </div>
  );
}
