import { NavLink, Link } from 'react-router-dom';
import { ArrowLeftIcon } from '@heroicons/react/20/solid';

import BrandWordmark from '~/components/common/brandWordmark';
import { ADMIN_NAV } from '~/layouts/adminLayout/constants';
import { ROUTES } from '~/utils/routes';

// Sidebar quản trị UI 2.0 (Khuôn D): rộng 240px, nền tối #111114, logo + nhãn đỏ Admin,
// 3 mục chính có chấm #FF6B6B khi đang chọn và lối về trang người dùng ở đáy.
export default function AdminSidebar() {
  return (
    <aside
      aria-label="Điều hướng quản trị"
      className="sticky top-0 hidden h-screen w-sidebar shrink-0 flex-col bg-canvas-dark px-4 py-6 text-white lg:flex"
    >
      <div className="mb-8 flex items-center justify-between gap-2 px-2">
        <Link
          to={ROUTES.admin.dashboard}
          aria-label="ScholarsGo Admin — Tổng quan"
          className="rounded-control py-0.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-dark"
        >
          <BrandWordmark dark className="text-xl" />
        </Link>
        <span className="rounded-pill bg-brand-600 px-2.5 py-0.5 text-label-sm font-bold text-white">
          Admin
        </span>
      </div>

      <nav className="flex flex-col gap-1">
        {ADMIN_NAV.map(({ to, label, icon: Icon, end }) => (
          <NavLink
            key={to}
            to={to}
            end={end}
            className={({ isActive }) =>
              `flex h-nav items-center justify-between rounded-control px-3 text-ui font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-dark ${
                isActive
                  ? 'bg-white/10 font-semibold text-white'
                  : 'text-white/70 hover:bg-white/5 hover:text-white'
              }`
            }
          >
            {({ isActive }) => (
              <>
                <span className="flex items-center gap-3">
                  <Icon className="size-4 shrink-0" aria-hidden="true" />
                  <span>{label}</span>
                </span>
                {isActive && <span className="size-2 rounded-pill bg-brand-dark" aria-hidden="true" />}
              </>
            )}
          </NavLink>
        ))}
      </nav>

      <div className="mt-auto border-t border-white/10 pt-4">
        <Link
          to={ROUTES.home}
          className="flex h-nav items-center gap-2.5 rounded-control px-3 text-ui font-medium text-white/70 transition-colors hover:bg-white/5 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-dark"
        >
          <ArrowLeftIcon className="size-4 shrink-0" aria-hidden="true" />
          Về trang người dùng
        </Link>
      </div>
    </aside>
  );
}
