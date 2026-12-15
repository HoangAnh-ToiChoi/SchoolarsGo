import { Link } from 'react-router-dom';
import {
  ArrowDownIcon,
  ArrowRightIcon,
  CheckCircleIcon,
  ClockIcon,
} from '@heroicons/react/20/solid';

import { Badge } from '~/components/ui/badge';
import { Button } from '~/components/ui/button';
import { HERO_CONTENT, PREVIEW_SAMPLE } from '~/pages/home/constants';
import { ROUTES } from '~/utils/routes';

function PreviewChecklistItem({ item }) {
  const Icon = item.done ? CheckCircleIcon : ClockIcon;
  const iconTone = item.done ? 'text-open-fg' : 'text-soon-fg';
  const labelTone = item.done ? 'text-fg' : 'text-fg-muted';

  return (
    <li className="flex min-w-0 items-center gap-2">
      <Icon className={`size-4 shrink-0 ${iconTone}`} aria-hidden="true" />
      <span className={`min-w-0 truncate text-ui ${labelTone}`}>{item.label}</span>
    </li>
  );
}

// Khối mở đầu giới thiệu ScholarsGo kèm UI Preview tĩnh nhẹ (không 3D/WebGL), khớp khung fallback để tránh CLS
export default function HeroSection() {
  return (
    <div className="min-w-0 rounded-tile border border-line bg-surface p-5 shadow-tile sm:p-6 lg:p-8">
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
          className="min-w-0 space-y-3.5 rounded-tile border border-line bg-surface p-4 shadow-tile sm:p-5 lg:col-span-5"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="min-w-0 truncate text-label font-semibold text-fg-muted">
              {PREVIEW_SAMPLE.headerLabel}
            </span>
            <Badge variant="open">{PREVIEW_SAMPLE.statusLabel}</Badge>
          </div>

          <div className="min-w-0 space-y-1">
            <p className="break-words text-block-title text-heading">{PREVIEW_SAMPLE.scholarshipTitle}</p>
            <p className="truncate text-ui text-fg-muted">{PREVIEW_SAMPLE.sponsor}</p>
            <p className="flex flex-wrap items-center gap-x-2 gap-y-1 pt-0.5 text-label text-fg-soft">
              <span>{PREVIEW_SAMPLE.country}</span>
              <span aria-hidden="true">·</span>
              <span>{PREVIEW_SAMPLE.deadlineLabel}</span>
              <span aria-hidden="true">·</span>
              <span className="font-semibold text-open-fg">{PREVIEW_SAMPLE.matchLabel}</span>
            </p>
          </div>

          <div className="space-y-2 rounded-inner border border-line-soft bg-canvas p-3">
            <div className="flex items-center justify-between gap-2">
              <span className="min-w-0 truncate text-label font-medium text-fg-secondary">
                {PREVIEW_SAMPLE.progressLabel}
              </span>
              <span className="shrink-0 text-label font-semibold text-brand-600">
                {PREVIEW_SAMPLE.progressPercent}%
              </span>
            </div>
            <div className="h-2 w-full overflow-hidden rounded-full bg-track">
              <div
                className="h-full rounded-full bg-brand-600 transition-[width] duration-200 motion-reduce:transition-none"
                style={{ width: `${PREVIEW_SAMPLE.progressPercent}%` }}
              />
            </div>
          </div>

          <ul className="space-y-1.5">
            {PREVIEW_SAMPLE.checklist.map((item) => (
              <PreviewChecklistItem key={item.label} item={item} />
            ))}
          </ul>
        </div>
      </div>
    </div>
  );
}
