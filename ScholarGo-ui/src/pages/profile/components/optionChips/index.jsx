import { useState } from 'react';
import { MagnifyingGlassIcon } from '@heroicons/react/20/solid';

import FilterChip from '~/components/common/filterChip';
import OptionSearch from '~/pages/profile/components/optionSearch';
import { GOAL_POPULAR_COUNT } from '~/pages/profile/constants';
import { findOption } from '~/pages/profile/helpers';

// Ô chọn dạng chip: mục phổ biến hiện sẵn, mục khác tìm ngay tại chỗ. Bấm lại chip đang chọn thì bỏ chọn
export default function OptionChips({ field, value, onChange }) {
  const [isSearching, setIsSearching] = useState(false);
  const { label, options, searchLabel } = field;
  const selected = findOption(options, value);
  const popular = searchLabel ? options.slice(0, GOAL_POPULAR_COUNT) : options;
  const shown = selected && !popular.includes(selected) ? [selected, ...popular] : popular;
  const labelId = `field-${field.key}-label`;

  const handlePick = (option) => {
    onChange(option.value);
    setIsSearching(false);
  };

  return (
    <div role="group" aria-labelledby={labelId} className="flex min-w-0 flex-col gap-2 md:col-span-2">
      <span id={labelId} className="text-xs font-semibold text-fg-soft">{label}</span>

      <div className="flex flex-wrap gap-2">
        {shown.map((option) => (
          <FilterChip
            key={option.value}
            active={option === selected}
            onClick={() => onChange(option === selected ? '' : option.value)}
          >
            {option.label}
          </FilterChip>
        ))}
        {searchLabel && !isSearching && (
          <FilterChip active={false} onClick={() => setIsSearching(true)} className="gap-1.5 border-dashed">
            <MagnifyingGlassIcon className="size-4" aria-hidden="true" />
            {searchLabel}
          </FilterChip>
        )}
      </div>

      {isSearching && (
        <OptionSearch label={searchLabel} options={options} onPick={handlePick} onClose={() => setIsSearching(false)} />
      )}
      {value && !selected && (
        <p className="text-xs text-soon-fg">
          Bạn đã lưu “{value}”, hệ thống chưa nhận ra. Hãy chọn lại một mục để được gợi ý đúng.
        </p>
      )}
    </div>
  );
}
