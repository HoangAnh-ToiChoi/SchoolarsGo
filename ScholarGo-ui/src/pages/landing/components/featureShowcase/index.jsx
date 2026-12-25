import {
  BellAlertIcon,
  CalendarDaysIcon,
  DocumentTextIcon,
  SparklesIcon,
} from '@heroicons/react/24/solid';

import { Badge } from '~/components/ui/badge';
import { CORE_FEATURES } from '~/pages/landing/constants';

const FEATURE_ICONS = {
  'cv-autofill': DocumentTextIcon,
  'eligibility-recommend': SparklesIcon,
  'two-level-alerts': BellAlertIcon,
  'applications-deadlines': CalendarDaysIcon,
};

// Lưới 2x2 giới thiệu 4 tính năng cốt lõi có thật của ScholarsGo kèm nhãn chứng thực ngắn
export default function FeatureShowcase() {
  return (
    <section
      id="tinh-nang"
      aria-labelledby="features-heading"
      className="scroll-mt-sticky border-b border-line-soft bg-surface"
    >
      <div className="mx-auto max-w-6xl px-4 py-14 sm:px-6 sm:py-20 lg:px-8">
        <div className="max-w-2xl">
          <p className="text-label font-semibold uppercase tracking-wide text-brand-600">Tính năng cốt lõi</p>
          <h2 id="features-heading" className="mt-2 text-page-title text-heading sm:text-landing-section">
            Mọi công cụ bạn cần từ lúc tìm học bổng đến ngày nộp hồ sơ
          </h2>
          <p className="mt-3 text-ui-lg text-fg-muted">
            Thay vì mở hàng chục tab, ghi chú rời rạc rồi bỏ sót hạn nộp, ScholarsGo gom toàn bộ quy trình săn học bổng vào một không gian rõ ràng.
          </p>
        </div>

        <div className="mt-10 grid grid-cols-1 gap-5 md:grid-cols-2">
          {CORE_FEATURES.map((feature) => {
            const Icon = FEATURE_ICONS[feature.id];
            return (
              <article
                key={feature.id}
                className="flex min-w-0 flex-col justify-between rounded-tile border border-line bg-surface p-6 shadow-tile transition-colors duration-200 hover:border-brand-200"
              >
                <div className="min-w-0">
                  <span className="inline-flex size-10 items-center justify-center rounded-inner bg-brand-50 text-brand-600">
                    <Icon className="size-5" aria-hidden="true" />
                  </span>
                  <h3 className="mt-4 break-words text-card-title text-heading">{feature.title}</h3>
                  <p className="mt-2 text-ui-lg text-fg-muted">{feature.description}</p>
                </div>

                <div className="mt-5 pt-4 border-t border-line-soft">
                  <Badge variant="neutral">{feature.proof}</Badge>
                </div>
              </article>
            );
          })}
        </div>
      </div>
    </section>
  );
}
