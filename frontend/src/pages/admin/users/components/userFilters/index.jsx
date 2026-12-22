import { MagnifyingGlassIcon } from '@heroicons/react/20/solid';

import { Button } from '~/components/ui/button';
import { ROLE_OPTIONS, STATUS_OPTIONS } from '~/pages/admin/users/constants';

const SELECT_CLASS =
  'h-control rounded-inner border border-line bg-surface px-3.5 text-ui text-heading transition-colors focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-ring/20';

export default function UserFilters({ searchInput, setSearchInput, submitSearch, role, changeRole, status, changeStatus }) {
  return (
    <div className="mb-6 flex flex-col gap-3 rounded-tile border border-line bg-surface p-4 shadow-tile sm:flex-row sm:items-center">
      <form onSubmit={submitSearch} className="flex flex-1 gap-2">
        <div className="relative flex-1">
          <MagnifyingGlassIcon className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-fg-muted" aria-hidden="true" />
          <input
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            placeholder="Tìm theo email hoặc tên..."
            aria-label="Tìm người dùng theo email hoặc tên"
            className="h-control w-full rounded-pill border border-line bg-canvas pl-10 pr-4 text-ui text-heading placeholder:text-fg-muted transition-colors focus:border-brand-600 focus:bg-surface focus:outline-none focus:ring-2 focus:ring-ring/20"
          />
        </div>
        <Button type="submit">Tìm</Button>
      </form>
      <div className="flex flex-wrap gap-2">
        <select value={role} onChange={(e) => changeRole(e.target.value)} aria-label="Lọc theo vai trò" className={SELECT_CLASS}>
          {ROLE_OPTIONS.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
        </select>
        <select value={status} onChange={(e) => changeStatus(e.target.value)} aria-label="Lọc theo trạng thái" className={SELECT_CLASS}>
          {STATUS_OPTIONS.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
        </select>
      </div>
    </div>
  );
}
