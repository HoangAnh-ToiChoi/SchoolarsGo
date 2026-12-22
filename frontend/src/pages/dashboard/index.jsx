import { Link, Navigate, useLocation } from 'react-router-dom';
import { useSelector } from 'react-redux';
import { SignalSlashIcon } from '@heroicons/react/20/solid';

import Reveal from '~/components/common/reveal';
import SlowLoading from '~/components/common/slowLoading';
import { Button } from '~/components/ui/button';
import { Skeleton } from '~/components/ui/skeleton';
import { useSlowLoading } from '~/hooks/useSlowLoading';
import MetricGrid from '~/pages/dashboard/components/metricGrid';
import RecentApplications from '~/pages/dashboard/components/recentApplications';
import UpcomingDeadlines from '~/pages/dashboard/components/upcomingDeadlines';
import { useDashboardData } from '~/pages/dashboard/hooks';
import { selectUser } from '~/store/slices/authSlice';
import { ALERTS_ANCHOR, ROUTES } from '~/utils/routes';

function getFirstName(fullName) {
  const parts = String(fullName || '').trim().split(/\s+/).filter(Boolean);
  return parts.length > 0 ? parts[parts.length - 1] : 'bạn';
}

// Trang Tổng quan UI 2.0 (Khuôn C): lời chào Playfair đỏ + 4 ô số (ô 7 ngày nền mực) + Hạn sắp tới & Đơn gần đây.
// Đường dẫn cũ /dashboard?tab=profile tự chuyển sang /profile (giữ nguyên #scholarshipAlerts nếu có).
export default function DashboardPage() {
  const { search, hash } = useLocation();
  const user = useSelector(selectUser);
  const data = useDashboardData();
  const isSlow = useSlowLoading(data.isLoading);

  const tab = new URLSearchParams(search).get('tab');
  if (tab === 'profile') {
    const target = hash === `#${ALERTS_ANCHOR}` ? ROUTES.scholarshipAlerts : ROUTES.profile;
    return <Navigate to={target} replace />;
  }

  if (data.isLoading) {
    return (
      <section className="flex flex-col gap-6" role="status">
        <span className="sr-only">Đang tải trang tổng quan…</span>
        {isSlow && <SlowLoading />}
        <Skeleton className="h-32 w-full rounded-tile" />
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {Array.from({ length: 4 }, (_, i) => (
            <Skeleton key={i} className="h-28 rounded-tile" />
          ))}
        </div>
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          <Skeleton className="h-64 rounded-tile" />
          <Skeleton className="h-64 rounded-tile" />
        </div>
      </section>
    );
  }

  if (data.isOffline) {
    return (
      <section role="status" className="flex flex-col items-center rounded-tile border border-dashed border-line bg-surface p-10 text-center shadow-tile">
        <SignalSlashIcon className="size-7 text-fg-muted" aria-hidden="true" />
        <p className="mt-3 text-block-title text-heading">Đang chờ kết nối mạng</p>
        <p className="mt-1 text-ui text-fg-muted">Tổng quan sẽ tải lại ngay khi có mạng.</p>
        <Button type="button" variant="outline" onClick={data.refetch} className="mt-4">
          Thử lại
        </Button>
      </section>
    );
  }

  if (data.isError) {
    return (
      <section role="alert" className="rounded-tile border border-line bg-surface p-10 text-center shadow-tile">
        <p className="text-block-title text-heading">Không tải được trang tổng quan</p>
        <p className="mt-1 text-ui text-fg-muted">Đã xảy ra sự cố kết nối máy chủ. Vui lòng thử lại.</p>
        <Button type="button" variant="outline" onClick={data.refetch} className="mt-4">
          Thử lại
        </Button>
      </section>
    );
  }

  const firstName = getFirstName(user?.full_name);
  const accentPhrase = data.urgentWeekCount > 0
    ? `còn ${data.urgentWeekCount} hạn tuần này.`
    : 'mọi hạn nộp đang trong tầm kiểm soát.';

  const reminderText = data.urgentDraftApp
    ? `${data.urgentDraftApp.scholarship.title} còn ${data.urgentDraftDays} ngày — mở đơn để hoàn thiện nốt giấy tờ cần nộp.`
    : 'Theo dõi các học bổng đã lưu, đơn đang chuẩn bị và mức độ hoàn thiện hồ sơ của bạn.';

  return (
    <section className="flex min-w-0 flex-col gap-6" aria-labelledby="dashboard-title">
      <Reveal index={0}>
        <header className="flex flex-col justify-between gap-5 rounded-tile border border-line bg-surface p-6 shadow-tile lg:flex-row lg:items-center">
          <div className="min-w-0">
            <h1 id="dashboard-title" className="text-page-title font-extrabold text-heading sm:text-hero-title">
              Chào {firstName},{' '}
              <em className="font-display font-semibold italic text-brand-600">{accentPhrase}</em>
            </h1>
            <p className="mt-2 max-w-2xl text-ui-lg text-fg-muted">{reminderText}</p>
          </div>

          <div className="flex shrink-0 flex-wrap items-center gap-2.5">
            {data.urgentDraftApp ? (
              <Button asChild>
                <Link to={ROUTES.applicationDetail(data.urgentDraftApp.id)}>Mở đơn gấp nhất</Link>
              </Button>
            ) : (
              <Button asChild>
                <Link to={ROUTES.home}>Khám phá học bổng</Link>
              </Button>
            )}
            <Button asChild variant="outline">
              <Link to={ROUTES.deadlines}>Xem lịch hạn</Link>
            </Button>
          </div>
        </header>
      </Reveal>

      <Reveal index={1}>
        <MetricGrid stats={data.cardStats} />
      </Reveal>

      <Reveal index={2}>
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          <UpcomingDeadlines scholarships={data.upcomingDeadlines} />
          <RecentApplications applications={data.recentApplications} />
        </div>
      </Reveal>
    </section>
  );
}
