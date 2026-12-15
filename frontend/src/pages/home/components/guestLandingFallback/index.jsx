import { Link } from 'react-router-dom';
import { ArrowDownIcon, ArrowRightIcon } from '@heroicons/react/20/solid';

import { Button } from '~/components/ui/button';
import { Skeleton } from '~/components/ui/skeleton';
import { HERO_CONTENT } from '~/pages/home/constants';
import { ROUTES } from '~/utils/routes';

// Khung chờ nhẹ giữ ổn định bố cục Hero và cho phép bấm Đăng ký/Đăng nhập ngay khi chunk đang tải
export default function GuestLandingFallback() {
  return (
    <section
      aria-label="Giới thiệu ScholarsGo"
      className="min-w-0 rounded-tile border border-line bg-surface p-5 shadow-tile sm:p-6 lg:p-8"
    >
      <div className="grid grid-cols-1 items-center gap-6 lg:grid-cols-12 lg:gap-8">
        <div className="min-w-0 space-y-4 lg:col-span-7">
          <p className="inline-flex max-w-full items-center rounded-control border border-brand-200 bg-brand-50 px-3 py-1 text-label font-semibold text-brand-600">
            {HERO_CONTENT.eyebrow}
          </p>
          <h2 className="text-page-title text-heading sm:text-hero-title">{HERO_CONTENT.title}</h2>
          <p className="max-w-xl text-ui-lg text-fg-muted">{HERO_CONTENT.description}</p>

          <div className="flex flex-wrap items-center gap-3 pt-1">
            <Button
              asChild
              className="h-control rounded-control px-5 motion-reduce:transform-none motion-reduce:transition-none"
            >
              <Link to={ROUTES.register}>
                {HERO_CONTENT.primaryCta}
                <ArrowRightIcon aria-hidden="true" />
              </Link>
            </Button>
            <Button
              asChild
              variant="outline"
              className="h-control rounded-control px-5 motion-reduce:transform-none motion-reduce:transition-none"
            >
              <Link to={ROUTES.login}>{HERO_CONTENT.secondaryCta}</Link>
            </Button>
            <a
              href={HERO_CONTENT.exploreHref}
              className="inline-flex h-control items-center gap-1.5 rounded-control px-2 text-ui-lg font-semibold text-brand-600 transition-colors duration-150 hover:text-brand-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40 motion-reduce:transform-none motion-reduce:transition-none"
            >
              {HERO_CONTENT.exploreLinkLabel}
              <ArrowDownIcon className="size-4 shrink-0" aria-hidden="true" />
            </a>
          </div>
        </div>

        <div
          aria-hidden="true"
          className="min-w-0 space-y-3.5 rounded-tile border border-line-soft bg-canvas p-4 sm:p-5 lg:col-span-5"
        >
          <div className="flex items-center justify-between gap-2">
            <Skeleton className="h-4 w-32 motion-reduce:animate-none" />
            <Skeleton className="h-6 w-24 rounded-control motion-reduce:animate-none" />
          </div>
          <div className="space-y-2">
            <Skeleton className="h-5 w-4/5 motion-reduce:animate-none" />
            <Skeleton className="h-4 w-1/2 motion-reduce:animate-none" />
          </div>
          <div className="space-y-2 rounded-inner border border-line-soft bg-surface p-3">
            <div className="flex items-center justify-between gap-2">
              <Skeleton className="h-3.5 w-36 motion-reduce:animate-none" />
              <Skeleton className="h-3.5 w-10 motion-reduce:animate-none" />
            </div>
            <Skeleton className="h-2 w-full rounded-full motion-reduce:animate-none" />
          </div>
          <div className="space-y-2">
            <Skeleton className="h-4 w-full motion-reduce:animate-none" />
            <Skeleton className="h-4 w-11/12 motion-reduce:animate-none" />
            <Skeleton className="h-4 w-5/6 motion-reduce:animate-none" />
            <Skeleton className="h-4 w-3/4 motion-reduce:animate-none" />
          </div>
        </div>
      </div>
    </section>
  );
}
