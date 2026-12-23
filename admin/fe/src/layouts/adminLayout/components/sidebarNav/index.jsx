import { NavLink } from 'react-router-dom';
import { ArrowRightStartOnRectangleIcon } from '@heroicons/react/24/outline';
import toast from 'react-hot-toast';

import BrandWordmark from '~/components/brandWordmark';
import { useLogout } from '~/hooks/useSession';
import { ADMIN_NAV } from '~/layouts/adminLayout/constants';

const ITEM_CLASS =
  'flex h-control items-center gap-3 rounded-control px-3 text-ui font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-dark lg:h-nav';
const IDLE_CLASS = 'text-white/70 hover:bg-white/5 hover:text-white';

const getItemClass = ({ isActive }) => `${ITEM_CLASS} ${isActive ? 'bg-brand-600 font-semibold text-white' : IDLE_CLASS}`;

// Ruột của thanh bên, dùng chung cho sidebar và ngăn kéo điện thoại
export default function SidebarNav({ onNavigate }) {
  const logout = useLogout();
  const handleLogout = () => logout.mutate(undefined, { onError: (error) => toast.error(error.message) });

  return (
    <div className="flex h-full flex-col overflow-y-auto px-4 py-6 text-white">
      <div className="mb-6 flex items-center gap-2 px-3">
        <BrandWordmark dark className="text-xl" />
        <span className="rounded-pill border border-white/20 px-2 py-0.5 text-label-sm font-semibold text-white/80">Admin</span>
      </div>

      <nav aria-label="Điều hướng quản trị" className="space-y-5">
        {ADMIN_NAV.map(({ group, items }) => (
          <div key={group}>
            <p className="mb-1.5 px-3 text-label-sm font-semibold text-white/50">{group}</p>
            <ul className="space-y-0.5">
              {items.map(({ to, label, icon: Icon }) => (
                <li key={to}>
                  <NavLink to={to} end onClick={onNavigate} className={getItemClass}>
                    <Icon className="size-5 shrink-0" aria-hidden="true" />
                    {label}
                  </NavLink>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </nav>

      <div className="mt-auto pt-6">
        <button type="button" onClick={handleLogout} disabled={logout.isPending} className={`${ITEM_CLASS} ${IDLE_CLASS} w-full disabled:opacity-50`}>
          <ArrowRightStartOnRectangleIcon className="size-5 shrink-0" aria-hidden="true" />
          Đăng xuất
        </button>
      </div>
    </div>
  );
}
