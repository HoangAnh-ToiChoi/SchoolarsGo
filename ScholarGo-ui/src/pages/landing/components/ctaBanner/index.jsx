import { Link } from 'react-router-dom';
import { ArrowRightIcon } from '@heroicons/react/20/solid';

import { Button } from '~/components/ui/button';
import { CTA_COPY } from '~/pages/landing/constants';
import { ROUTES } from '~/utils/routes';

// Dải kêu gọi hành động cuối trang nền brand-600 tương phản cao (màu phẳng, không gradient)
export default function CtaBanner({ isAuthenticated }) {
  return (
    <section aria-labelledby="cta-heading" className="bg-surface">
      <div className="mx-auto max-w-6xl px-4 py-14 sm:px-6 sm:py-20 lg:px-8">
        <div className="rounded-tile bg-brand-600 px-6 py-10 text-center text-white sm:px-10 sm:py-14">
          <h2 id="cta-heading" className="mx-auto max-w-2xl break-words text-page-title text-white sm:text-landing-section">
            {CTA_COPY.title}
          </h2>
          <p className="mx-auto mt-3 max-w-2xl text-ui-lg text-brand-100">
            {CTA_COPY.description}
          </p>

          <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
            {isAuthenticated ? (
              <Button
                asChild
                variant="secondary"
                className="h-control rounded-control bg-surface px-6 text-brand-700 hover:bg-brand-50"
              >
                <Link to={ROUTES.home}>
                  {CTA_COPY.authenticatedCta}
                  <ArrowRightIcon aria-hidden="true" />
                </Link>
              </Button>
            ) : (
              <>
                <Button
                  asChild
                  variant="secondary"
                  className="h-control rounded-control bg-surface px-6 text-brand-700 hover:bg-brand-50"
                >
                  <Link to={ROUTES.register}>
                    {CTA_COPY.primaryCta}
                    <ArrowRightIcon aria-hidden="true" />
                  </Link>
                </Button>
                <Link
                  to={ROUTES.scholarships}
                  className="inline-flex h-control items-center justify-center rounded-control border border-white/30 px-5 text-ui-lg font-semibold text-white transition-colors duration-150 hover:bg-brand-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/60"
                >
                  {CTA_COPY.secondaryCta}
                </Link>
              </>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
