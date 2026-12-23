import { useState } from 'react';
import { Link } from 'react-router-dom';
import { AcademicCapIcon, Bars3Icon, XMarkIcon } from '@heroicons/react/24/solid';
import { ArrowRightIcon } from '@heroicons/react/20/solid';

import { Button } from '~/components/ui/button';
import { HERO_COPY, LANDING_ANCHORS } from '~/pages/landing/constants';
import { ROUTES } from '~/utils/routes';

// Thanh điều hướng marketing độc lập cho Landing Page: không sidebar, không ô tìm kiếm app, không chuông thông báo
export default function LandingNavbar({ isAuthenticated }) {
  const [menuOpen, setMenuOpen] = useState(false);

  return (
    <header className="sticky top-0 z-30 border-b border-line bg-surface/95 backdrop-blur-sm">
      <div className="mx-auto flex h-header max-w-6xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
        <Link
          to={ROUTES.home}
          aria-label="ScholarsGo — Trang giới thiệu"
          className="flex shrink-0 items-center gap-2.5 rounded-control outline-none focus-visible:ring-2 focus-visible:ring-ring/40"
        >
          <span className="flex size-8 shrink-0 items-center justify-center rounded-inner bg-brand-600">
            <AcademicCapIcon className="size-4.5 text-white" aria-hidden="true" />
          </span>
          <span className="text-card-title text-fg">ScholarsGo</span>
        </Link>

        <nav aria-label="Điều hướng giới thiệu" className="hidden items-center gap-1 md:flex">
          {LANDING_ANCHORS.map((item) => (
            <a
              key={item.href}
              href={item.href}
              className="rounded-control px-3 py-2 text-ui-lg font-medium text-fg-soft transition-colors duration-150 hover:bg-hover hover:text-fg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40"
            >
              {item.label}
            </a>
          ))}
        </nav>

        <div className="hidden items-center gap-2 md:flex">
          {isAuthenticated ? (
            <Button asChild className="h-control rounded-control px-4">
              <Link to={ROUTES.home}>
                {HERO_COPY.authenticatedCta}
                <ArrowRightIcon aria-hidden="true" />
              </Link>
            </Button>
          ) : (
            <>
              <Button asChild variant="ghost" className="h-control rounded-control px-3.5 text-fg-secondary">
                <Link to={ROUTES.login}>Đăng nhập</Link>
              </Button>
              <Button asChild className="h-control rounded-control px-4">
                <Link to={ROUTES.register}>{HERO_COPY.primaryCta}</Link>
              </Button>
            </>
          )}
        </div>

        <button
          type="button"
          onClick={() => setMenuOpen((prev) => !prev)}
          aria-expanded={menuOpen}
          aria-controls="landing-mobile-nav"
          aria-label={menuOpen ? 'Đóng menu điều hướng' : 'Mở menu điều hướng'}
          className="flex size-10 items-center justify-center rounded-control text-fg-soft transition-colors duration-150 hover:bg-hover hover:text-fg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40 md:hidden"
        >
          {menuOpen ? <XMarkIcon className="size-5" aria-hidden="true" /> : <Bars3Icon className="size-5" aria-hidden="true" />}
        </button>
      </div>

      {menuOpen && (
        <nav
          id="landing-mobile-nav"
          aria-label="Điều hướng di động"
          className="border-t border-line-soft bg-surface px-4 pb-4 pt-3 md:hidden"
        >
          <ul className="space-y-1">
            {LANDING_ANCHORS.map((item) => (
              <li key={item.href}>
                <a
                  href={item.href}
                  onClick={() => setMenuOpen(false)}
                  className="flex h-control items-center rounded-control px-3 text-ui-lg font-medium text-fg-secondary transition-colors duration-150 hover:bg-hover hover:text-fg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40"
                >
                  {item.label}
                </a>
              </li>
            ))}
          </ul>

          <div className="mt-3 flex flex-col gap-2 border-t border-line-soft pt-3">
            {isAuthenticated ? (
              <Button asChild className="h-control w-full rounded-control">
                <Link to={ROUTES.home} onClick={() => setMenuOpen(false)}>
                  {HERO_COPY.authenticatedCta}
                  <ArrowRightIcon aria-hidden="true" />
                </Link>
              </Button>
            ) : (
              <>
                <Button asChild variant="outline" className="h-control w-full rounded-control">
                  <Link to={ROUTES.login} onClick={() => setMenuOpen(false)}>
                    Đăng nhập
                  </Link>
                </Button>
                <Button asChild className="h-control w-full rounded-control">
                  <Link to={ROUTES.register} onClick={() => setMenuOpen(false)}>
                    {HERO_COPY.primaryCta}
                  </Link>
                </Button>
              </>
            )}
          </div>
        </nav>
      )}
    </header>
  );
}
