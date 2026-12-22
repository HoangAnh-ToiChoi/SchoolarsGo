// Chip lọc viên thuốc: chọn = nền mực chữ trắng, chưa chọn = nền trắng viền xám.
// Điện thoại cao 44px cho vừa ngón tay, từ sm trở lên 32px. asTab: chip là một tab trong role="tablist".
export default function FilterChip({ active, asTab = false, onClick, className = '', children }) {
  const stateProps = asTab ? { role: 'tab', 'aria-selected': active } : { 'aria-pressed': active };

  return (
    <button
      type="button"
      {...stateProps}
      onClick={onClick}
      className={`inline-flex h-control shrink-0 items-center rounded-pill border px-4 text-chip font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40 sm:h-chip sm:px-3.5 ${
        active
          ? 'border-heading bg-heading text-white'
          : 'border-line bg-surface text-heading hover:border-line-strong'
      } ${className}`}
    >
      {children}
    </button>
  );
}
