import { CheckIcon, PlusIcon } from '@heroicons/react/20/solid';

// Nút "+ So sánh" ở góc thẻ đã lưu, viền đỏ khi đang chọn
export default function CompareToggle({ title, selected, onToggle }) {
  const Icon = selected ? CheckIcon : PlusIcon;

  return (
    <button
      type="button"
      aria-pressed={selected}
      aria-label={selected ? `Bỏ ${title} khỏi so sánh` : `So sánh ${title}`}
      onClick={onToggle}
      className={`inline-flex h-9 items-center gap-1 rounded-pill border px-2.5 text-label font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40 ${
        selected
          ? 'border-brand-600 bg-brand-50 text-brand-600'
          : 'border-line bg-surface text-heading hover:border-line-strong'
      }`}
    >
      <Icon className="size-3.5" aria-hidden="true" />
      <span>So sánh</span>
    </button>
  );
}
