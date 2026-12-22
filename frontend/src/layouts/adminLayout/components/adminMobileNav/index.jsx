import { NavLink, Link } from 'react-router-dom';
import { ArrowLeftIcon } from '@heroicons/react/24/outline';

import { ADMIN_NAV } from '~/layouts/adminLayout/constants';
import { ROUTES } from '~/utils/routes';

// Thanh điều hướng dự phòng dưới màn hình nhỏ (< lg) cho khu vực quản trị
export default function AdminMobileNav() {
  return (
    <nav
      aria-label="Điều hướng quản trị di động"
      className="fixed bottom-0 left-0 right-0 z-50 flex h-tabbar border-t border-white/10 bg-canvas-dark text-white lg:hidden"
    >
      <Link
        to={ROUTES.home}
        className="flex flex-1 flex-col items-center justify-center gap-1 text-label-sm font-medium text-white/65 transition-colors hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-dark"
      >
        <ArrowLeftIcon className="size-5" aria-hidden="true" />
        <span>Ứng dụng</span>
      </Link>
      {ADMIN_NAV.map(({ to, label, icon: Icon, end }) => (
        <NavLink
          key={to}
          to={to}
          end={end}
          className={({ isActive }) =>
            `flex flex-1 flex-col items-center justify-center gap-1 text-label-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-dark ${
              isActive ? 'font-bold text-brand-dark' : 'text-white/65 hover:text-white'
            }`
          }
        >
          <Icon className="size-5" aria-hidden="true" />
          <span>{label}</span>
        </NavLink>
      ))}
    </nav>
  );
}
