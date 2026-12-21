import { forwardRef } from 'react';
import { MagnifyingGlassIcon } from '@heroicons/react/24/solid';
import { XMarkIcon } from '@heroicons/react/16/solid';

import { cn } from '~/utils/cn';

// Ô tìm kiếm viên thuốc UI 2.0 trên header. Bấm vào ô (onFocus) thì mở bảng bộ lọc; nút "Tìm" gửi form.
const SearchInput = forwardRef(({ value, onChange, onFocus, isOpen, controlsId }, ref) => (
  <div
    className={cn(
      'flex h-control items-center gap-2 rounded-pill border pl-3.5 pr-1.5 transition-[background-color,border-color,box-shadow] duration-150',
      isOpen
        ? 'border-brand-600 bg-surface shadow-search ring-2 ring-brand-600/15'
        : 'border-line bg-canvas hover:border-line-strong'
    )}
  >
    <label className="flex min-w-0 flex-1 items-center gap-2 text-fg-muted">
      <MagnifyingGlassIcon className="size-4 shrink-0" aria-hidden="true" />
      <span className="sr-only">Tìm học bổng</span>
      <input
        ref={ref}
        type="search"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        onFocus={onFocus}
        onClick={onFocus}
        // Esc chỉ đóng bảng bộ lọc; chặn hành vi mặc định của ô search là xóa sạch chữ
        onKeyDown={(e) => e.key === 'Escape' && e.preventDefault()}
        placeholder="Tìm học bổng, ngành, quốc gia…"
        aria-expanded={isOpen}
        aria-controls={controlsId}
        autoComplete="off"
        className="min-w-0 flex-1 bg-transparent text-ui text-heading outline-none placeholder:text-fg-muted [&::-webkit-search-cancel-button]:hidden"
      />
    </label>
    {value && (
      <button
        type="button"
        onClick={() => onChange('')}
        aria-label="Xóa từ khóa"
        className="flex size-7 shrink-0 items-center justify-center rounded-pill bg-hover text-fg-muted transition-colors hover:bg-track hover:text-heading focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40"
      >
        <XMarkIcon className="size-3.5" aria-hidden="true" />
      </button>
    )}
    <button
      type="submit"
      className="h-8 shrink-0 rounded-pill bg-brand-600 px-3.5 text-label font-semibold text-white transition-colors hover:bg-brand-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40"
    >
      Tìm
    </button>
  </div>
));
SearchInput.displayName = 'SearchInput';

export default SearchInput;
