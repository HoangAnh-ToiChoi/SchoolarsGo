import { useId } from 'react';
import { ExclamationCircleIcon } from '@heroicons/react/20/solid';

import { cn } from '~/utils/cn';

// Ô nhập chuẩn UI 2.0 cho các trang Auth: cao 44px (h-control), bo 12px (rounded-inner),
// viền đỏ khi focus/lỗi; báo lỗi luôn có icon + chữ (không chỉ đổi màu).
export default function AuthField({
  id,
  label,
  hint,
  error,
  rightSlot,
  className,
  ...inputProps
}) {
  const autoId = useId();
  const fieldId = id || autoId;
  const errorId = `${fieldId}-error`;
  const hintId = `${fieldId}-hint`;
  const describedBy = error ? errorId : hint ? hintId : undefined;

  return (
    <div className={cn('flex flex-col gap-1.5', className)}>
      <div className="flex items-center justify-between gap-2">
        <label htmlFor={fieldId} className="text-ui font-semibold text-heading">
          {label}
        </label>
        {rightSlot}
      </div>

      <input
        id={fieldId}
        aria-invalid={error ? 'true' : undefined}
        aria-describedby={describedBy}
        className={`text-ui ${cn(
          'h-control w-full rounded-inner border bg-surface px-3.5 text-heading outline-none transition-[border-color,box-shadow] duration-150 placeholder:text-fg-muted',
          error
            ? 'border-danger-600 ring-2 ring-danger-600/15 focus:border-danger-600'
            : 'border-line hover:border-line-strong focus:border-brand-600 focus:ring-2 focus:ring-brand-600/15'
        )}`}
        {...inputProps}
      />

      {error && (
        <p id={errorId} role="alert" className="flex items-start gap-1.5 text-label font-medium text-danger-600">
          <ExclamationCircleIcon className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
          <span>{error}</span>
        </p>
      )}
      {!error && hint && (
        <p id={hintId} className="text-label text-fg-muted">
          {hint}
        </p>
      )}
    </div>
  );
}
