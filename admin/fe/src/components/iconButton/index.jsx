import { cn } from '~/utils/cn';

const TONES = {
  default: 'text-heading hover:bg-hover',
  muted: 'text-fg-muted hover:bg-hover hover:text-heading',
  soon: 'text-soon-fg hover:bg-soon-bg',
  danger: 'text-urgent-fg hover:bg-urgent-bg',
};

// Nút chỉ có icon trong bảng: label bắt buộc (trình đọc màn hình đọc, rê chuột hiện)
export default function IconButton({ icon: Icon, label, tone = 'default', className, ...props }) {
  return (
    <button
      type="button"
      title={label}
      aria-label={label}
      className={cn(
        'inline-flex size-10 items-center justify-center rounded-control transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40 disabled:opacity-40',
        TONES[tone],
        className
      )}
      {...props}
    >
      <Icon className="size-4" aria-hidden="true" />
    </button>
  );
}
