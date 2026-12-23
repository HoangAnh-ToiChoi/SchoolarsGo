import {
  AcademicCapIcon,
  ArrowRightStartOnRectangleIcon,
  BellIcon,
  FolderIcon,
  ShieldCheckIcon,
} from '@heroicons/react/24/outline';

import UserAvatar from '~/layouts/userLayout/components/userAvatar';
import { getInitials } from '~/layouts/userLayout/helpers';
import { PROFILE_SECTIONS } from '~/pages/profile/helpers';

const SECTION_ICONS = {
  academic: AcademicCapIcon,
  documents: FolderIcon,
  alerts: BellIcon,
  account: ShieldCheckIcon,
};

// Cột menu trái (desktop md+) của trang Hồ sơ UI 2.0: avatar, tên, % hoàn thiện và 5 mục điều hướng.
export default function ProfileSidebar({ user, completionPercent, activeSection, onSelectSection, onLogout }) {
  const initials = getInitials(user?.full_name || 'SG');

  return (
    <aside className="rounded-tile border border-line bg-surface p-5 shadow-tile md:sticky md:top-sticky">
      <div className="flex items-center gap-3 pb-4">
        <UserAvatar src={user?.avatar_url} initials={initials} className="size-11" />
        <div className="min-w-0">
          <p className="truncate text-ui-lg font-bold text-heading">{user?.full_name || 'Tài khoản'}</p>
          <p className="mt-0.5 text-label font-semibold text-fg-muted">Hồ sơ {completionPercent}%</p>
        </div>
      </div>

      <div className="mb-4 h-1.5 w-full overflow-hidden rounded-pill bg-track" aria-hidden="true">
        <div className="h-full rounded-pill bg-heading transition-[width] duration-300" style={{ width: `${completionPercent}%` }} />
      </div>

      <nav aria-label="Mục hồ sơ" className="flex flex-col gap-1 border-t border-line-soft pt-3">
        {PROFILE_SECTIONS.map((item) => {
          const Icon = SECTION_ICONS[item.id];
          const active = activeSection === item.id;
          return (
            <button
              key={item.id}
              type="button"
              aria-current={active ? 'page' : undefined}
              onClick={() => onSelectSection(item.id)}
              className={`flex h-control items-center gap-2.5 rounded-inner px-3 text-left text-ui transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40 ${
                active
                  ? 'bg-heading font-semibold text-white'
                  : 'font-medium text-fg-secondary hover:bg-hover hover:text-heading'
              }`}
            >
              <Icon className="size-4 shrink-0" aria-hidden="true" />
              <span className="truncate">{item.label}</span>
            </button>
          );
        })}

        <div className="my-2 border-t border-line-soft" />

        <button
          type="button"
          onClick={onLogout}
          className="flex h-control items-center gap-2.5 rounded-inner px-3 text-left text-ui font-medium text-danger-600 transition-colors hover:bg-brand-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40"
        >
          <ArrowRightStartOnRectangleIcon className="size-4 shrink-0" aria-hidden="true" />
          <span>Đăng xuất</span>
        </button>
      </nav>
    </aside>
  );
}
