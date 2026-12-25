import { useState } from 'react';

import FilterChip from '~/components/common/filterChip';
import { Button } from '~/components/ui/button';
import { CONTROL_CLASS, GOAL_SEARCH_LIMIT } from '~/pages/profile/constants';
import { searchOptions } from '~/pages/profile/helpers';

// Ô tìm của optionChips: gõ để lọc, bấm chip hoặc Enter để chọn, Esc để đóng
export default function OptionSearch({ label, options, onPick, onClose }) {
  const [query, setQuery] = useState('');
  const results = searchOptions(options, query, GOAL_SEARCH_LIMIT);
  const isEmpty = query.trim() !== '' && results.length === 0;

  const handleKeyDown = (event) => {
    if (event.key === 'Escape') onClose();
    if (event.key !== 'Enter') return;

    // Enter ở đây là chọn mục đầu, không phải lưu cả form
    event.preventDefault();
    if (results.length > 0) onPick(results[0]);
  };

  return (
    <div className="flex flex-col gap-2">
      <div className="flex max-w-sm items-center gap-2">
        <input
          type="text"
          autoFocus
          autoComplete="off"
          aria-label={label}
          placeholder="Gõ để tìm, có dấu hay không đều được"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          onKeyDown={handleKeyDown}
          className={CONTROL_CLASS}
        />
        <Button type="button" variant="ghost" size="sm" onClick={onClose}>Đóng</Button>
      </div>

      <div className="flex flex-wrap gap-2" aria-live="polite">
        {results.map((option) => (
          <FilterChip key={option.value} active={false} onClick={() => onPick(option)}>{option.label}</FilterChip>
        ))}
        {isEmpty && <p className="text-xs text-fg-muted">Không có mục nào khớp. Thử tên khác, hoặc tên tiếng Anh.</p>}
      </div>
    </div>
  );
}
