import { Link, useLocation } from 'react-router-dom';
import { useSelector } from 'react-redux';

import { MOBILE_TAB_ITEMS } from '~/layouts/userLayout/constants';
import { isNavTabActive, resolveNavPath } from '~/layouts/userLayout/helpers';
import { selectIsAuthenticated } from '~/store/slices/authSlice';

// Thanh 5 tab cố định ở đáy màn hình trên điện thoại (< md), cao 68px (h-tabbar).
// Mục đang chọn nổi bật bằng chữ + icon đỏ và vạch đỏ ở mép trên.
export default function MobileTabBar() {
  const location = useLocation();
  const isAuthenticated = useSelector(selectIsAuthenticated);

  return (
    <nav aria-label="Điều hướng di động" className="fixed inset-x-0 bottom-0 z-30 h-tabbar border-t border-line bg-surface md:hidden">
      <ul className="mx-auto grid h-full max-w-app grid-cols-5">
        {MOBILE_TAB_ITEMS.map((item) => {
          const active = isNavTabActive(item.id, location);
          const to = resolveNavPath(item, isAuthenticated);
          const Icon = item.icon;
          return (
            <li key={item.id} className="min-w-0">
              <Link
                to={to}
                aria-current={active ? 'page' : undefined}
                className={`relative flex h-full min-h-11 min-w-0 flex-col items-center justify-center gap-1 px-1 text-label-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring/40 ${
                  active ? 'font-bold text-brand-600' : 'font-medium text-fg-muted hover:text-heading'
                }`}
              >
                {active && <span aria-hidden="true" className="absolute inset-x-3 top-0 h-indicator rounded-b-pill bg-brand-600" />}
                <Icon className="size-5 shrink-0" aria-hidden="true" />
                <span className="max-w-full truncate">{item.label}</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
