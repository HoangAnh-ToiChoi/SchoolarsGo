import { Link } from 'react-router-dom';

import { FOOTER_PRODUCT_LINKS } from '~/pages/landing/constants';
import { ROUTES } from '~/utils/routes';

// Chân trang nền trong suốt nằm đáy màn mở đầu và màn cuối: chữ mực có quầng trắng mờ để đọc được trên mọi nền
export default function LiftFooter() {
  return (
    <footer className="border-t border-line/70 [text-shadow:0_1px_8px_white]">
      <div className="mx-auto flex max-w-content flex-col gap-2 px-5 py-4 text-label font-semibold text-heading md:flex-row md:items-center md:justify-between md:px-8">
        <span>
          Scholars<span className="text-brand-600">Go</span>, đồ án của nhóm TAN
        </span>
        <ul className="flex flex-wrap gap-x-5 gap-y-1 text-fg-muted">
          {FOOTER_PRODUCT_LINKS.map((item) => (
            <li key={item.to}>
              <Link to={item.to} className="rounded-control outline-none hover:text-heading focus-visible:ring-2 focus-visible:ring-ring/50">
                {item.label}
              </Link>
            </li>
          ))}
          <li>
            <Link to={ROUTES.register} className="rounded-control outline-none hover:text-heading focus-visible:ring-2 focus-visible:ring-ring/50">
              Tạo tài khoản
            </Link>
          </li>
        </ul>
      </div>
    </footer>
  );
}
