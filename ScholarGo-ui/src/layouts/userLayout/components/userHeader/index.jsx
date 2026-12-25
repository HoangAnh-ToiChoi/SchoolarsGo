import { Link, useLocation } from 'react-router-dom';
import { useSelector } from 'react-redux';

import NotificationMenu from '~/layouts/userLayout/components/notificationMenu';
import UserMenu from '~/layouts/userLayout/components/userMenu';
import { APP_NAV_TABS } from '~/layouts/userLayout/constants';
import { isNavTabActive, resolveNavPath } from '~/layouts/userLayout/helpers';
import BrandWordmark from '~/components/common/brandWordmark';
import ScholarshipFilter from '~/components/scholarshipFilter';
import { ROUTES } from '~/utils/routes';
import { selectIsAuthenticated } from '~/store/slices/authSlice';

// Header app 2 tầng theo UI 2.0 (dùng chung cho Khuôn B và C):
// - Hàng 1 (64px): logo chữ | ô tìm kiếm viên thuốc giữa | chuông thông báo + avatar tài khoản.
//   Trên điện thoại (< md): ô tìm kiếm xếp xuống hàng 2 toàn chiều rộng để không bị bóp hẹp.
// - Hàng 2 (md+): dải 8 tab điều hướng ngang cuộn được, gạch chân đỏ 2px ở mục đang chọn.
export default function UserHeader() {
  const location = useLocation();
  const isAuthenticated = useSelector(selectIsAuthenticated);

  return (
    <header className="sticky top-0 z-30 border-b border-line bg-surface">
      <div className="mx-auto grid max-w-app grid-cols-[1fr_auto] items-center gap-x-3 gap-y-2.5 px-4 py-2.5 sm:px-6 md:h-header md:grid-cols-[auto_minmax(0,1fr)_auto] md:gap-4 md:py-0 lg:grid-cols-[1fr_minmax(0,520px)_1fr] lg:gap-6">
        <Link
          to={ROUTES.home}
          aria-label="ScholarsGo — Trang chủ"
          className="justify-self-start rounded-control py-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40"
        >
          <BrandWordmark className="text-xl" />
        </Link>

        <div className="order-3 col-span-2 min-w-0 md:order-2 md:col-span-1">
          <ScholarshipFilter />
        </div>

        <div className="order-2 flex items-center gap-2 justify-self-end md:order-3">
          <NotificationMenu />
          <UserMenu />
        </div>
      </div>

      <div className="hidden border-t border-line-soft md:block">
        <nav aria-label="Điều hướng chính" className="mx-auto flex max-w-app items-center gap-1 overflow-x-auto px-4 sm:px-6">
          {APP_NAV_TABS.map((tab) => {
            const active = isNavTabActive(tab.id, location);
            const to = resolveNavPath(tab, isAuthenticated);
            // first:ml-auto + last:mr-auto căn giữa dải tab thẳng hàng ô tìm kiếm; khi dải dài hơn màn hình,
            // margin tự co về 0 nên vẫn cuộn ngang được từ tab đầu (justify-center sẽ cắt mất tab bên trái).
            return (
              <Link
                key={tab.id}
                to={to}
                aria-current={active ? 'page' : undefined}
                className={`relative inline-flex h-11 shrink-0 items-center whitespace-nowrap border-b-2 px-3 text-ui transition-colors first:ml-auto last:mr-auto focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40 ${
                  active
                    ? 'border-brand-600 font-semibold text-heading'
                    : 'border-transparent font-medium text-fg-muted hover:text-heading'
                }`}
              >
                {/* Bản chữ đậm vô hình giữ sẵn bề rộng: đổi tab không làm cả dải xô lệch vì chữ đậm rộng hơn */}
                <span className="inline-grid">
                  <span aria-hidden="true" className="invisible col-start-1 row-start-1 font-semibold">{tab.label}</span>
                  <span className="col-start-1 row-start-1 text-center">{tab.label}</span>
                </span>
              </Link>
            );
          })}
        </nav>
      </div>
    </header>
  );
}
