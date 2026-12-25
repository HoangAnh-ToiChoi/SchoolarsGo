import { Link } from 'react-router-dom';
import {
  AcademicCapIcon,
  ArrowRightStartOnRectangleIcon,
  BellIcon,
  BookmarkIcon,
  CalendarDaysIcon,
  ChevronRightIcon,
  FolderIcon,
  NewspaperIcon,
  ShieldCheckIcon,
  SparklesIcon,
} from '@heroicons/react/24/outline';

import UserAvatar from '~/layouts/userLayout/components/userAvatar';
import { getInitials } from '~/layouts/userLayout/helpers';
import { ROUTES } from '~/utils/routes';

// Menu tổng trên điện thoại (< md) tại /profile theo mục 7 brief UI 2.0:
// dẫn sang cả 4 mục hồ sơ lẫn các màn không nằm trên MobileTabBar (Đã lưu, Lịch hạn, Gợi ý, Tin tức).
export default function ProfileMobileMenu({
  user,
  completionPercent,
  documentCount,
  savedCount,
  onSelectSection,
  onLogout,
}) {
  const initials = getInitials(user?.full_name || 'SG');

  const items = [
    { kind: 'section', id: 'academic', label: 'Hồ sơ học tập', icon: AcademicCapIcon },
    {
      kind: 'section',
      id: 'documents',
      label: 'Tài liệu của tôi',
      meta: documentCount > 0 ? `${documentCount} tệp` : null,
      icon: FolderIcon,
    },
    {
      kind: 'link',
      to: ROUTES.saved,
      label: 'Đã lưu',
      meta: savedCount > 0 ? `${savedCount} học bổng` : null,
      icon: BookmarkIcon,
    },
    { kind: 'link', to: ROUTES.deadlines, label: 'Lịch hạn nộp', icon: CalendarDaysIcon },
    { kind: 'link', to: ROUTES.recommend, label: 'Gợi ý cho tôi', icon: SparklesIcon },
    { kind: 'link', to: ROUTES.news, label: 'Tin tức du học', icon: NewspaperIcon },
    { kind: 'section', id: 'alerts', label: 'Nhắc học bổng mới', icon: BellIcon },
    { kind: 'section', id: 'account', label: 'Tài khoản và bảo mật', icon: ShieldCheckIcon },
  ];

  return (
    <div className="flex flex-col gap-4">
      <div className="rounded-tile border border-line bg-surface p-5 shadow-tile">
        <div className="flex items-center gap-3.5">
          <UserAvatar src={user?.avatar_url} initials={initials} className="size-12" />
          <div className="min-w-0">
            <h1 className="truncate text-card-title text-heading">{user?.full_name || 'Tài khoản'}</h1>
            {user?.email && <p className="truncate text-label text-fg-muted">{user.email}</p>}
          </div>
        </div>

        <button
          type="button"
          onClick={() => onSelectSection('academic')}
          className="mt-4 flex w-full items-center justify-between gap-3 rounded-inner border border-line-soft bg-canvas px-4 py-3 text-left transition-colors hover:border-line-strong focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40"
        >
          <div>
            <p className="text-ui font-semibold text-heading">Hồ sơ hoàn thành {completionPercent}%</p>
            <p className="mt-0.5 text-label text-fg-muted">Cập nhật để nhận gợi ý chính xác hơn</p>
          </div>
          <span className="shrink-0 text-ui font-semibold text-brand-600">Bổ sung →</span>
        </button>
      </div>

      <nav aria-label="Menu hồ sơ và tiện ích" className="overflow-hidden rounded-tile border border-line bg-surface shadow-tile">
        <ul className="divide-y divide-line-soft">
          {items.map((item) => {
            const Icon = item.icon;
            const rowClass =
              'flex min-h-12 w-full items-center gap-3 px-4 py-3 text-left text-ui font-medium text-heading transition-colors hover:bg-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring/40';
            const inner = (
              <>
                <Icon className="size-5 shrink-0 text-fg-muted" aria-hidden="true" />
                <span className="min-w-0 flex-1 truncate">{item.label}</span>
                {item.meta && <span className="shrink-0 text-label text-fg-muted">{item.meta}</span>}
                <ChevronRightIcon className="size-4 shrink-0 text-fg-muted" aria-hidden="true" />
              </>
            );

            return (
              <li key={item.label}>
                {item.kind === 'link' ? (
                  <Link to={item.to} className={rowClass}>
                    {inner}
                  </Link>
                ) : (
                  <button type="button" onClick={() => onSelectSection(item.id)} className={rowClass}>
                    {inner}
                  </button>
                )}
              </li>
            );
          })}
        </ul>
      </nav>

      <button
        type="button"
        onClick={onLogout}
        className="flex h-control w-full items-center justify-center gap-2 rounded-pill border border-urgent-line bg-surface text-ui font-semibold text-danger-600 transition-colors hover:bg-brand-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40"
      >
        <ArrowRightStartOnRectangleIcon className="size-4" aria-hidden="true" />
        Đăng xuất
      </button>
    </div>
  );
}
