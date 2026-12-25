import { MagnifyingGlassIcon } from '@heroicons/react/20/solid';

import { Button } from '~/components/ui/button';

const FIELD_CLASS =
  'h-control border border-line text-ui text-heading transition-colors placeholder:text-fg-muted focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-ring/20';

/**
 * Hàng tìm kiếm + bộ lọc của mọi trang danh sách. Không truyền searchLabel thì ẩn ô tìm.
 * selects: [{ key, label, options: [{ value, label }] }]
 */
export default function ListToolbar({ searchLabel, selects = [], searchInput, setSearchInput, submitSearch, values, setValue }) {
  return (
    <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center">
      {searchLabel && (
        <form onSubmit={submitSearch} role="search" className="flex min-w-0 flex-1 gap-2 sm:max-w-xl">
          <div className="relative min-w-0 flex-1">
            <MagnifyingGlassIcon className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-fg-muted" aria-hidden="true" />
            <input
              type="search"
              value={searchInput}
              maxLength={100}
              onChange={(event) => setSearchInput(event.target.value)}
              placeholder={searchLabel}
              aria-label={searchLabel}
              className={`${FIELD_CLASS} w-full rounded-pill bg-surface pl-10 pr-4`}
            />
          </div>
          <Button type="submit" variant="secondary">Tìm</Button>
        </form>
      )}
      {selects.map(({ key, label, options }) => (
        <select
          key={key}
          value={values[key] ?? ''}
          onChange={(event) => setValue(key, event.target.value)}
          aria-label={label}
          className={`${FIELD_CLASS} w-full rounded-inner bg-surface px-3.5 sm:w-auto`}
        >
          <option value="">{label}</option>
          {options.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
        </select>
      ))}
    </div>
  );
}
