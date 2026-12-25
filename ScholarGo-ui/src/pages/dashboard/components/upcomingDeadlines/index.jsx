import { Link } from 'react-router-dom';

import DeadlineBadge from '~/components/scholarship/deadlineBadge';
import { ROUTES } from '~/utils/routes';
import { COUNTRY_LABELS, labelOf, scholarshipPath } from '~/utils/scholarship';

function parseDateBadge(deadline) {
  const d = new Date(deadline);
  if (Number.isNaN(d.getTime())) return { day: '--', month: 'TH --' };
  return {
    day: String(d.getDate()).padStart(2, '0'),
    month: `TH ${d.getMonth() + 1}`,
  };
}

// Khối "Hạn sắp tới" UI 2.0: ô ngày lớn ("22 / TH 12"), tên học bổng, quốc gia và chip hạn nộp.
export default function UpcomingDeadlines({ scholarships }) {
  return (
    <section className="flex flex-col rounded-tile border border-line bg-surface p-5 shadow-tile sm:p-6">
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-card-title text-heading">Hạn sắp tới</h2>
        <Link
          to={ROUTES.deadlines}
          className="text-ui font-semibold text-brand-600 transition-colors hover:text-brand-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40"
        >
          Lịch hạn →
        </Link>
      </div>

      {scholarships.length === 0 ? (
        <p className="mt-5 rounded-inner border border-dashed border-line bg-canvas p-6 text-center text-ui text-fg-muted">
          Chưa có học bổng nào sắp hết hạn trong 30 ngày tới.
        </p>
      ) : (
        <ul className="mt-4 divide-y divide-line-soft">
          {scholarships.map((scholarship) => {
            const { day, month } = parseDateBadge(scholarship.deadline);
            const country = labelOf(COUNTRY_LABELS, scholarship.country);
            return (
              <li key={scholarship.id} className="py-3.5 first:pt-1 last:pb-0">
                <Link
                  to={scholarshipPath(scholarship)}
                  className="group flex items-center gap-4 rounded-inner outline-none focus-visible:ring-2 focus-visible:ring-ring/40"
                >
                  <div className="flex size-14 shrink-0 flex-col items-center justify-center rounded-inner border border-line bg-canvas text-center">
                    <span className="text-block-title font-extrabold leading-none text-heading">{day}</span>
                    <span className="mt-1 text-micro font-bold uppercase tracking-wider text-fg-muted">{month}</span>
                  </div>

                  <div className="min-w-0 flex-1">
                    <p className="truncate text-ui-lg font-bold text-heading transition-colors group-hover:text-brand-600">
                      {scholarship.title}
                    </p>
                    <div className="mt-1.5 flex flex-wrap items-center gap-2">
                      {country && <span className="text-label text-fg-muted">{country}</span>}
                      <DeadlineBadge deadline={scholarship.deadline} />
                    </div>
                  </div>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
