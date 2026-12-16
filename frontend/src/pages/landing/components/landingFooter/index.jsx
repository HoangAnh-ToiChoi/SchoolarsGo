import { Link } from 'react-router-dom';
import { AcademicCapIcon } from '@heroicons/react/24/solid';

import { FOOTER_ACCOUNT_LINKS, FOOTER_PRODUCT_LINKS } from '~/pages/landing/constants';
import { ROUTES } from '~/utils/routes';

// Chân trang độc lập của Landing Page với liên kết điều hướng nhanh vào sản phẩm và tài khoản
export default function LandingFooter() {
  return (
    <footer className="border-t border-line bg-canvas">
      <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 gap-8 md:grid-cols-12">
          <div className="min-w-0 md:col-span-5">
            <Link
              to={ROUTES.home}
              className="inline-flex items-center gap-2.5 rounded-control outline-none focus-visible:ring-2 focus-visible:ring-ring/40"
            >
              <span className="flex size-8 shrink-0 items-center justify-center rounded-inner bg-brand-600">
                <AcademicCapIcon className="size-4.5 text-white" aria-hidden="true" />
              </span>
              <span className="text-card-title text-fg">ScholarsGo</span>
            </Link>
            <p className="mt-3 max-w-sm text-ui text-fg-muted">
              Nền tảng tổng hợp học bổng du học & trong nước, đối chiếu điều kiện, gợi ý theo hồ sơ và quản lý hạn nộp dành cho sinh viên Việt Nam.
            </p>
          </div>

          <div className="md:col-span-3">
            <h3 className="text-label font-semibold uppercase tracking-wide text-heading">Khám phá</h3>
            <ul className="mt-3 space-y-2">
              {FOOTER_PRODUCT_LINKS.map((item) => (
                <li key={item.to}>
                  <Link
                    to={item.to}
                    className="rounded-control text-ui text-fg-soft transition-colors duration-150 hover:text-brand-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40"
                  >
                    {item.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          <div className="md:col-span-4">
            <h3 className="text-label font-semibold uppercase tracking-wide text-heading">Tài khoản</h3>
            <ul className="mt-3 space-y-2">
              {FOOTER_ACCOUNT_LINKS.map((item) => (
                <li key={item.to}>
                  <Link
                    to={item.to}
                    className="rounded-control text-ui text-fg-soft transition-colors duration-150 hover:text-brand-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40"
                  >
                    {item.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        </div>

        <div className="mt-10 flex flex-wrap items-center justify-between gap-2 border-t border-line-soft pt-6 text-label text-fg-muted">
          <p>ScholarsGo — Đồng hành cùng sinh viên Việt Nam săn học bổng.</p>
          <p>Miễn phí sử dụng · Dữ liệu cập nhật định kỳ</p>
        </div>
      </div>
    </footer>
  );
}
