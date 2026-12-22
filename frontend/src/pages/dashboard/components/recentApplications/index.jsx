import { Link } from 'react-router-dom';

import StatusBadge from '~/components/application/statusBadge';
import { getChecklistProgress } from '~/utils/application';
import { ROUTES } from '~/utils/routes';

// Khối "Đơn gần đây" UI 2.0: tên học bổng, chip trạng thái và thanh % tiến độ giấy tờ.
export default function RecentApplications({ applications }) {
  return (
    <section className="flex flex-col rounded-tile border border-line bg-surface p-5 shadow-tile sm:p-6">
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-card-title text-heading">Đơn gần đây</h2>
        <Link
          to={ROUTES.applications}
          className="text-ui font-semibold text-brand-600 transition-colors hover:text-brand-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40"
        >
          Tất cả đơn →
        </Link>
      </div>

      {applications.length === 0 ? (
        <div className="mt-5 rounded-inner border border-dashed border-line bg-canvas p-6 text-center">
          <p className="text-ui text-fg-muted">Bạn chưa tạo đơn ứng tuyển nào.</p>
          <Link
            to={ROUTES.home}
            className="mt-2 inline-block text-ui font-semibold text-brand-600 hover:text-brand-700"
          >
            Khám phá học bổng →
          </Link>
        </div>
      ) : (
        <ul className="mt-4 divide-y divide-line-soft">
          {applications.map((app) => {
            const { done, total } = getChecklistProgress(app.checklist);
            const percent = total > 0 ? Math.round((done / total) * 100) : 0;
            return (
              <li key={app.id} className="py-3.5 first:pt-1 last:pb-0">
                <Link
                  to={ROUTES.applicationDetail(app.id)}
                  className="group block rounded-inner outline-none focus-visible:ring-2 focus-visible:ring-ring/40"
                >
                  <div className="flex items-start justify-between gap-3">
                    <p className="min-w-0 truncate text-ui-lg font-bold text-heading transition-colors group-hover:text-brand-600">
                      {app.scholarship?.title || 'Đơn ứng tuyển'}
                    </p>
                    <StatusBadge status={app.status} />
                  </div>

                  <div className="mt-2.5 flex items-center gap-3">
                    <div
                      className="h-1.5 flex-1 overflow-hidden rounded-pill bg-track"
                      role="progressbar"
                      aria-label="Tiến độ giấy tờ"
                      aria-valuenow={percent}
                      aria-valuemin={0}
                      aria-valuemax={100}
                    >
                      <div
                        className={`h-full rounded-pill ${percent === 100 ? 'bg-open-fg' : 'bg-heading'}`}
                        style={{ width: `${percent}%` }}
                      />
                    </div>
                    <span className="shrink-0 text-label font-semibold text-fg-muted">
                      {total > 0 ? `${done}/${total} giấy tờ` : 'Chưa có giấy tờ'}
                    </span>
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
