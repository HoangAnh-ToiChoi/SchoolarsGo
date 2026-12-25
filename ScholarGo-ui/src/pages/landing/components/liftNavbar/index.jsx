import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Bars3Icon, XMarkIcon } from '@heroicons/react/24/solid';

import { Button } from '~/components/ui/button';
import { LIFT_SCREENS } from '~/pages/landing/constants';
import { ROUTES } from '~/utils/routes';

const NAV_ITEMS = LIFT_SCREENS.map((screen, index) => ({ ...screen, index })).filter((screen) => screen.navLabel);

function NavButton({ item, active, onSelect, className }) {
  return (
    <button
      type="button"
      onClick={() => onSelect(item.index)}
      aria-current={active ? 'true' : undefined}
      className={`${className} outline-none transition-colors duration-150 focus-visible:ring-2 focus-visible:ring-ring/50 ${active ? 'text-brand-600' : 'text-heading hover:text-brand-600'}`}
    >
      {item.navLabel}
    </button>
  );
}

// Thanh trên cùng của landing: đứng tách riêng ở hàng trên cùng (không fixed đè lên chữ hay bị ảnh đè qua).
// Dưới lg gom menu vào nút ba gạch mở nổi bên dưới thanh điều hướng.
export default function LiftNavbar({ index, onSelect, isAuthenticated }) {
  const [open, setOpen] = useState(false);

  const select = (target) => {
    setOpen(false);
    onSelect(target);
  };

  return (
    <header className="relative z-30 shrink-0 border-b border-line-soft/70 bg-surface/95 backdrop-blur-sm">
      <div className="mx-auto flex h-header max-w-content items-center gap-6 px-5 md:px-8">
        {/* Hai bên cùng flex-1 basis-0 nên chia đều phần thừa: menu nằm đúng giữa màn dù logo hẹp hơn cụm nút phải */}
        <div className="flex flex-1 basis-0">
          <button type="button" onClick={() => select(0)} className="shrink-0 rounded-control text-card-title font-extrabold text-heading outline-none focus-visible:ring-2 focus-visible:ring-ring/50">
            Scholars<span className="text-brand-600">Go</span>
          </button>
        </div>

        <nav aria-label="Các màn giới thiệu" className="hidden items-center gap-6 lg:flex">
          {NAV_ITEMS.map((item) => (
            <NavButton key={item.id} item={item} active={item.index === index} onSelect={select} className={`py-2 text-ui font-semibold ${item.index === index ? 'shadow-[inset_0_-2px_0_currentColor]' : ''}`} />
          ))}
        </nav>

        <div className="flex flex-1 basis-0 items-center justify-end gap-2">
          {isAuthenticated ? (
            <Button asChild className="px-5">
              <Link to={ROUTES.scholarships}>Vào trang học bổng</Link>
            </Button>
          ) : (
            <>
              <Button asChild variant="ghost" className="hidden px-4 sm:inline-flex">
                <Link to={ROUTES.login}>Đăng nhập</Link>
              </Button>
              <Button asChild className="px-5">
                <Link to={ROUTES.register}>Tạo tài khoản</Link>
              </Button>
            </>
          )}
          <button
            type="button"
            onClick={() => setOpen((value) => !value)}
            aria-expanded={open}
            aria-controls="lift-mobile-nav"
            aria-label={open ? 'Đóng menu' : 'Mở menu'}
            className="flex size-control items-center justify-center rounded-pill border border-line bg-white text-heading outline-none focus-visible:ring-2 focus-visible:ring-ring/50 lg:hidden"
          >
            {open ? <XMarkIcon className="size-5" aria-hidden="true" /> : <Bars3Icon className="size-5" aria-hidden="true" />}
          </button>
        </div>
      </div>

      {open && (
        <nav id="lift-mobile-nav" aria-label="Các màn giới thiệu" className="absolute inset-x-4 top-full z-40 mt-1 rounded-panel border border-line bg-white p-2 shadow-menu lg:hidden">
          <ul>
            {NAV_ITEMS.map((item) => (
              <li key={item.id}>
                <NavButton item={item} active={item.index === index} onSelect={select} className="w-full rounded-control px-4 py-3 text-left text-ui-lg font-semibold" />
              </li>
            ))}
            {!isAuthenticated && (
              <li className="sm:hidden">
                <Link to={ROUTES.login} className="block rounded-control px-4 py-3 text-ui-lg font-semibold text-heading outline-none focus-visible:ring-2 focus-visible:ring-ring/50">Đăng nhập</Link>
              </li>
            )}
          </ul>
        </nav>
      )}
    </header>
  );
}
