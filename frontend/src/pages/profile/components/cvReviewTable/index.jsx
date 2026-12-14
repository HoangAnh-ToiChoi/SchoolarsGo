import CvCertificateEditor from '~/pages/profile/components/cvCertificateEditor';
import { CONTROL_CLASS, CV_DEGREE_LABELS } from '~/pages/profile/constants';
import { cn } from '~/utils/cn';

function RowEditor({ row, error, onChange }) {
  const inputId = `cv-field-${row.key}`;

  if (row.type === 'certificates') {
    return <CvCertificateEditor value={row.value} onChange={(next) => onChange(row.key, next)} />;
  }

  if (row.type === 'select') {
    return (
      <select
        id={inputId}
        value={row.value}
        onChange={(e) => onChange(row.key, e.target.value)}
        className={cn(CONTROL_CLASS, error && 'border-urgent-line')}
      >
        <option value="">Chọn bậc học</option>
        {row.options.map((opt) => (
          <option key={opt} value={opt}>
            {CV_DEGREE_LABELS[opt] || opt}
          </option>
        ))}
      </select>
    );
  }

  if (row.type === 'textarea') {
    return (
      <textarea
        id={inputId}
        rows={3}
        maxLength={row.maxLength}
        value={row.value}
        placeholder={row.placeholder}
        onChange={(e) => onChange(row.key, e.target.value)}
        className={cn(CONTROL_CLASS, 'h-auto py-2 resize-y', error && 'border-urgent-line')}
      />
    );
  }

  return (
    <input
      id={inputId}
      type={row.type}
      step={row.step}
      min={row.min}
      max={row.max}
      maxLength={row.maxLength}
      value={row.value}
      placeholder={row.placeholder}
      onChange={(e) => onChange(row.key, e.target.value)}
      className={cn(CONTROL_CLASS, error && 'border-urgent-line')}
    />
  );
}

export default function CvReviewTable({ rows, errors, onToggle, onChange }) {
  return (
    <div className="overflow-hidden rounded-inner border border-line">
      <div className="hidden grid-cols-[minmax(0,11.5rem)_minmax(0,0.8fr)_minmax(0,1.4fr)] gap-3 border-b border-line bg-canvas px-4 py-2.5 text-label font-semibold text-fg-soft sm:grid">
        <span>Chọn dùng</span>
        <span>Hiện tại</span>
        <span>Đọc từ CV (có thể sửa)</span>
      </div>

      <div className="divide-y divide-line">
        {rows.map((row) => {
          const checkId = `cv-use-${row.key}`;
          const fieldError = errors?.[row.key];

          return (
            <div
              key={row.key}
              className="grid grid-cols-1 gap-3 p-3.5 sm:grid-cols-[minmax(0,11.5rem)_minmax(0,0.8fr)_minmax(0,1.4fr)] sm:items-start sm:px-4"
            >
              <div className="flex items-start gap-2.5">
                <input
                  id={checkId}
                  type="checkbox"
                  checked={row.checked}
                  onChange={() => onToggle(row.key)}
                  className="mt-0.5 size-4 rounded border-line-strong text-brand-600 focus-visible:ring-2 focus-visible:ring-ring/40"
                />
                <label htmlFor={checkId} className="cursor-pointer text-ui font-semibold text-heading">
                  {row.label}
                </label>
              </div>

              <div className="min-w-0">
                <p className="text-label font-medium text-fg-muted sm:hidden">Hiện tại</p>
                <p className="break-words text-ui text-fg-secondary">{row.currentDisplay}</p>
              </div>

              <div className="min-w-0 space-y-1">
                {row.type === 'certificates' ? (
                  <p className="block text-label font-medium text-fg-muted sm:sr-only">
                    Đọc từ CV ({row.label})
                  </p>
                ) : (
                  <label htmlFor={`cv-field-${row.key}`} className="block text-label font-medium text-fg-muted sm:sr-only">
                    Đọc từ CV ({row.label})
                  </label>
                )}
                <RowEditor row={row} error={fieldError} onChange={onChange} />
                {fieldError && <p className="text-label text-urgent-fg">{fieldError}</p>}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
