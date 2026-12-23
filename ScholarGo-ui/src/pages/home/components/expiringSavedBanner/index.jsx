import { Link } from 'react-router-dom';

import { ROUTES } from '~/utils/routes';

// Banner hồng nhạt UI 2.0 ở đầu trang Khám phá: chỉ hiện khi người dùng đã đăng nhập và có học bổng đã lưu sắp hết hạn ≤ 7 ngày.
export default function ExpiringSavedBanner({ count }) {
  if (!count) return null;

  return (
    <div
      role="status"
      className="flex flex-wrap items-center justify-between gap-3 rounded-tile border border-brand-200 bg-brand-50 px-5 py-3.5"
    >
      <div className="flex min-w-0 items-center gap-2.5">
        <span aria-hidden="true" className="size-2 shrink-0 rounded-pill bg-brand-600" />
        <p className="text-ui text-heading">
          <strong className="font-bold">{count} học bổng bạn đã lưu</strong> hết hạn trong 7 ngày tới. Nộp sớm để kịp bổ sung giấy tờ.
        </p>
      </div>
      <Link
        to={ROUTES.deadlines}
        className="shrink-0 text-ui font-semibold text-brand-600 transition-colors hover:text-brand-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40"
      >
        Xem lịch hạn →
      </Link>
    </div>
  );
}
