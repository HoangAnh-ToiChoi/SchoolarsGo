import FilterChip from '~/components/common/filterChip';

export default function SavedTabs({ value, onChange, activeCount, expiredCount }) {
  const tabs = [
    { id: 'active', label: `Còn hạn (${activeCount})` },
    { id: 'expired', label: `Đã hết hạn (${expiredCount})` },
  ];

  return (
    <div className="flex flex-wrap items-center gap-2" role="tablist" aria-label="Lọc hạn học bổng đã lưu">
      {tabs.map((tab) => (
        <FilterChip key={tab.id} asTab active={value === tab.id} onClick={() => onChange(tab.id)}>
          {tab.label}
        </FilterChip>
      ))}
    </div>
  );
}
