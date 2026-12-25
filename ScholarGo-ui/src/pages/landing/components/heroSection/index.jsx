import { Link } from 'react-router-dom';
import { ArrowRightIcon, CheckCircleIcon } from '@heroicons/react/20/solid';

import { Button } from '~/components/ui/button';
import ProductShowcase from '~/pages/landing/components/productShowcase';
import { HERO_COPY, TRUST_CUES } from '~/pages/landing/constants';
import { ROUTES } from '~/utils/routes';

// Khối mở đầu căn giữa thoáng đãng kiểu editorial kèm cửa sổ xem thử sản phẩm tương tác phía dưới
export default function HeroSection({ isAuthenticated }) {
  return (
    <section aria-labelledby="landing-hero-title" className="border-b border-line-soft bg-surface">
      <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6 sm:py-16 lg:px-8 lg:py-20">
        <div className="mx-auto max-w-3xl text-center">
          <p className="inline-flex max-w-full items-center rounded-full border border-brand-200 bg-brand-50 px-3.5 py-1 text-label font-semibold text-brand-600">
            <span className="truncate">{HERO_COPY.eyebrow}</span>
          </p>

          <h1
            id="landing-hero-title"
            className="mt-5 break-words text-hero-title text-heading sm:text-landing-hero"
          >
            {HERO_COPY.title}
          </h1>

          <p className="mx-auto mt-4 max-w-2xl text-ui-lg text-fg-muted sm:text-body">
            {HERO_COPY.description}
          </p>

          <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
            {isAuthenticated ? (
              <Button asChild className="h-control rounded-control px-6">
                <Link to={ROUTES.home}>
                  {HERO_COPY.authenticatedCta}
                  <ArrowRightIcon aria-hidden="true" />
                </Link>
              </Button>
            ) : (
              <>
                <Button asChild className="h-control rounded-control px-6">
                  <Link to={ROUTES.register}>
                    {HERO_COPY.primaryCta}
                    <ArrowRightIcon aria-hidden="true" />
                  </Link>
                </Button>
                <Button asChild variant="outline" className="h-control rounded-control px-6">
                  <Link to={ROUTES.scholarships}>{HERO_COPY.secondaryCta}</Link>
                </Button>
              </>
            )}
          </div>

          <ul className="mt-8 flex flex-wrap items-center justify-center gap-x-6 gap-y-2.5">
            {TRUST_CUES.map((cue) => (
              <li key={cue} className="flex items-center gap-1.5 text-ui text-fg-soft">
                <CheckCircleIcon className="size-4 shrink-0 text-open-fg" aria-hidden="true" />
                <span>{cue}</span>
              </li>
            ))}
          </ul>
        </div>

        <div className="mt-10 sm:mt-14">
          <ProductShowcase />
        </div>
      </div>
    </section>
  );
}
