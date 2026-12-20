import { Link } from 'react-router-dom';
import { useSelector } from 'react-redux';
import { BellIcon, Cog6ToothIcon, SignalSlashIcon } from '@heroicons/react/24/solid';

import { Button } from '~/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '~/components/ui/dropdownMenu';
import NotificationItem from '~/layouts/userLayout/components/notificationMenu/notificationItem';
import { getNotificationMenuState } from '~/layouts/userLayout/helpers';
import { useNotifications } from '~/layouts/userLayout/hooks';
import { selectAuthLoading, selectIsAuthenticated } from '~/store/slices/authSlice';
import { ROUTES } from '~/utils/routes';

// Chuông trên header: bấm là sổ danh sách thông báo ngay tại chỗ, không có trang thông báo riêng.
export default function NotificationMenu() {
  const isAuthLoading = useSelector(selectAuthLoading);
  const isAuthenticated = useSelector(selectIsAuthenticated);
  const { items, unreadCount, isLoading, isError, fetchStatus, refetch, markRead, markAllRead } = useNotifications();
  const state = getNotificationMenuState({ isAuthLoading, isAuthenticated, isLoading, isError, fetchStatus, count: items.length });

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          variant="outline"
          size="icon-lg"
          aria-label={unreadCount ? `Thông báo, ${unreadCount} chưa đọc` : 'Thông báo'}
          className="relative text-fg-soft hover:border-line hover:bg-hover hover:text-fg-soft data-[state=open]:bg-hover"
        >
          <BellIcon aria-hidden="true" />
          {unreadCount > 0 && (
            <span
              aria-hidden="true"
              className="absolute -right-1 -top-1 flex size-4.5 items-center justify-center rounded-full border-2 border-surface bg-destructive px-1 text-micro font-bold leading-none text-white"
            >
              {unreadCount > 9 ? '9+' : unreadCount}
            </span>
          )}
        </Button>
      </DropdownMenuTrigger>

      <DropdownMenuContent
        align="end"
        sideOffset={8}
        collisionPadding={12}
        className="w-detail-panel max-w-[calc(100vw-24px)] rounded-xl border-line p-1.5 shadow-menu"
      >
        <div className="flex items-center justify-between gap-2 px-2.5 pb-2 pt-1.5">
          <p className="text-block-title text-heading">Thông báo</p>
          {unreadCount > 0 && (
            <DropdownMenuItem
              // Giữ menu mở sau khi đánh dấu để thấy các chấm chưa đọc biến mất
              onSelect={(event) => {
                event.preventDefault();
                markAllRead();
              }}
              className="h-7 rounded-control px-2 text-label font-semibold text-brand-600 focus:bg-brand-50 focus:text-brand-600"
            >
              Đánh dấu đã đọc
            </DropdownMenuItem>
          )}
        </div>
        <DropdownMenuSeparator className="-mx-1.5 bg-line-soft" />

        {state === 'guest' && (
          <EmptyState text="Đăng nhập để nhận nhắc hạn nộp và tin học bổng mới khớp bộ lọc bạn theo dõi.">
            <DropdownMenuItem asChild className="mt-3 h-8 justify-center rounded-control px-3 text-ui font-semibold text-brand-600 focus:bg-brand-50">
              <Link to={ROUTES.login}>Đăng nhập</Link>
            </DropdownMenuItem>
          </EmptyState>
        )}

        {state === 'loading' && <EmptyState text="Đang tải thông báo…" role="status" />}

        {state === 'offline' && (
          <EmptyState icon={SignalSlashIcon} text="Đang chờ kết nối mạng để tải thông báo." role="status">
            <DropdownMenuItem
              onSelect={(event) => {
                event.preventDefault();
                refetch();
              }}
              className="mt-3 h-8 justify-center rounded-control px-3 text-ui font-semibold text-brand-600 focus:bg-brand-50"
            >
              Thử lại
            </DropdownMenuItem>
          </EmptyState>
        )}

        {state === 'error' && (
          <EmptyState text="Không tải được thông báo." role="alert">
            <DropdownMenuItem
              onSelect={(event) => {
                event.preventDefault();
                refetch();
              }}
              className="mt-3 h-8 justify-center rounded-control px-3 text-ui font-semibold text-brand-600 focus:bg-brand-50"
            >
              Thử lại
            </DropdownMenuItem>
          </EmptyState>
        )}

        {state === 'empty' && (
          <EmptyState text="Chưa có thông báo. Lưu học bổng để được nhắc trước hạn nộp 14, 7 và 1 ngày, hoặc bật theo dõi để biết khi có học bổng mới." />
        )}

        {state === 'data' && (
          <div className="max-h-[min(420px,calc(100dvh-188px))] overflow-y-auto py-1">
            {items.map((item) => (
              <NotificationItem key={item.id} item={item} onRead={() => markRead(item.id)} />
            ))}
          </div>
        )}

        {isAuthenticated && (
          <>
            <DropdownMenuSeparator className="-mx-1.5 bg-line-soft" />
            <DropdownMenuItem asChild className="h-9 justify-center gap-2 rounded-control text-ui font-semibold text-brand-600 focus:bg-brand-50 focus:text-brand-600">
              <Link to={ROUTES.scholarshipAlerts}>
                <Cog6ToothIcon className="size-4" aria-hidden="true" />
                Quản lý theo dõi
              </Link>
            </DropdownMenuItem>
          </>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

function EmptyState({ text, icon: Icon = BellIcon, role, children }) {
  return (
    <div role={role} className="flex flex-col items-center px-6 py-8 text-center">
      <Icon className="size-6 text-fg-muted" aria-hidden="true" />
      <p className="mt-2 text-ui text-fg-muted">{text}</p>
      {children}
    </div>
  );
}
