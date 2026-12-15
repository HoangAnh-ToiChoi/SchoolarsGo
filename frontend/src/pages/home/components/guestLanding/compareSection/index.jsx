import { CheckIcon, XMarkIcon } from '@heroicons/react/20/solid';

import { Badge } from '~/components/ui/badge';
import { COMPARE_ITEMS } from '~/pages/home/constants';

// Khối so sánh 2 cột: tìm học bổng thủ công rời rạc và quản lý tập trung với ScholarsGo
export default function CompareSection() {
  return (
    <section aria-labelledby="compare-heading" className="min-w-0 space-y-4">
      <h2 id="compare-heading" className="text-card-title text-heading sm:text-page-title">
        Tìm học bổng tập trung thay vì rời rạc
      </h2>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <div className="min-w-0 rounded-tile border border-line bg-canvas p-5 sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-card-title text-heading">{COMPARE_ITEMS.manual.title}</h3>
            <Badge variant="neutral">{COMPARE_ITEMS.manual.badge}</Badge>
          </div>
          <ul className="mt-4 space-y-3">
            {COMPARE_ITEMS.manual.items.map((item) => (
              <li key={item} className="flex min-w-0 items-start gap-2.5 text-ui-lg text-fg-secondary">
                <XMarkIcon className="mt-0.5 size-5 shrink-0 text-urgent-fg" aria-hidden="true" />
                <span className="min-w-0 break-words">{item}</span>
              </li>
            ))}
          </ul>
        </div>

        <div className="min-w-0 rounded-tile border border-brand-200 bg-surface p-5 shadow-tile sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-card-title text-heading">{COMPARE_ITEMS.scholarsgo.title}</h3>
            <Badge variant="brand">{COMPARE_ITEMS.scholarsgo.badge}</Badge>
          </div>
          <ul className="mt-4 space-y-3">
            {COMPARE_ITEMS.scholarsgo.items.map((item) => (
              <li key={item} className="flex min-w-0 items-start gap-2.5 text-ui-lg text-fg">
                <CheckIcon className="mt-0.5 size-5 shrink-0 text-open-fg" aria-hidden="true" />
                <span className="min-w-0 break-words">{item}</span>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  );
}
