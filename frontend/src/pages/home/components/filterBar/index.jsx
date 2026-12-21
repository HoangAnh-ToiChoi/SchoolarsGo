import { ActiveFilters } from '~/components/scholarshipFilter';
import { useScholarshipFilters } from '~/hooks/useScholarshipFilters';

const QUICK_CHIPS = [
  { id: 'all', label: 'Tất cả', kind: 'reset' },
  { id: 'international', label: 'Du học', kind: 'scope', value: 'international' },
  { id: 'domestic', label: 'Trong nước', kind: 'scope', value: 'domestic' },
  { id: 'full', label: 'Toàn phần', kind: 'filter', key: 'coverage', value: 'Full' },
  { id: 'master', label: 'Thạc sĩ', kind: 'filter', key: 'degree', value: 'Master' },
  { id: 'bachelor', label: 'Đại học', kind: 'filter', key: 'degree', value: 'Bachelor' },
  { id: 'phd', label: 'Tiến sĩ', kind: 'filter', key: 'degree', value: 'PhD' },
];

// Hàng chip lọc viên thuốc UI 2.0 (chọn = nền mực #1D1D1F chữ trắng; chưa chọn = nền trắng viền #E5E7EB).
// Điện thoại cuộn ngang mượt (vùng chạm 44px); desktop tự xuống dòng gọn (32px).
export default function FilterBar({ scope, onScopeChange }) {
  const { filters, apply } = useScholarshipFilters();

  const isAllActive = scope === 'all' && !filters.coverage && !filters.degree;

  const isChipActive = (chip) => {
    if (chip.kind === 'reset') return isAllActive;
    if (chip.kind === 'scope') return scope === chip.value;
    return filters[chip.key] === chip.value;
  };

  const handleChipClick = (chip) => {
    if (chip.kind === 'reset') {
      onScopeChange('all');
      if (filters.coverage || filters.degree) {
        apply({ ...filters, coverage: '', degree: '' });
      }
      return;
    }

    if (chip.kind === 'scope') {
      onScopeChange(scope === chip.value ? 'all' : chip.value);
      return;
    }

    const nextValue = filters[chip.key] === chip.value ? '' : chip.value;
    apply({ ...filters, [chip.key]: nextValue });
  };

  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-center gap-2 overflow-x-auto pb-1 sm:flex-wrap sm:overflow-visible sm:pb-0" role="group" aria-label="Bộ lọc nhanh">
        {QUICK_CHIPS.map((chip) => {
          const active = isChipActive(chip);
          return (
            <button
              key={chip.id}
              type="button"
              aria-pressed={active}
              onClick={() => handleChipClick(chip)}
              className={`inline-flex h-control shrink-0 items-center rounded-pill border px-4 text-chip font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40 sm:h-chip sm:px-3.5 ${
                active
                  ? 'border-heading bg-heading text-white'
                  : 'border-line bg-surface text-heading hover:border-line-strong'
              }`}
            >
              {chip.label}
            </button>
          );
        })}
      </div>

      <ActiveFilters />
    </div>
  );
}
