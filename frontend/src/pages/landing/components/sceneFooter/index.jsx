import { Link } from 'react-router-dom';
import { AcademicCapIcon } from '@heroicons/react/24/solid';

import { FOOTER_PRODUCT_LINKS } from '~/pages/landing/constants';

// Chân cảnh mở đầu: cùng nội dung chân trang của landing nhưng nền trong suốt;
// chữ mực có viền sáng (textHalo) để đè lên ảnh hay thẻ vẫn đọc được
export default function SceneFooter() {
  return (
    <div className="textHalo relative z-10 border-t border-heading/10">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-x-6 gap-y-2 px-4 py-3 text-ui font-semibold text-heading sm:px-6 lg:px-8">
        <span className="flex items-center gap-2">
          <span className="flex size-6 shrink-0 items-center justify-center rounded-control bg-brand-600">
            <AcademicCapIcon className="size-3.5 text-white" aria-hidden="true" />
          </span>
          ScholarsGo · Đồ án của nhóm TAN
        </span>
        <nav aria-label="Liên kết nhanh" className="flex flex-wrap gap-x-4 gap-y-1">
          {FOOTER_PRODUCT_LINKS.map((item) => (
            <Link key={item.to} to={item.to} className="rounded-control transition-colors duration-150 hover:text-brand-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40">
              {item.label}
            </Link>
          ))}
        </nav>
      </div>
    </div>
  );
}
