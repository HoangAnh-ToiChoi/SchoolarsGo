import { useMemo } from 'react';
import { ExclamationCircleIcon, SignalSlashIcon } from '@heroicons/react/24/outline';

import AdminPageTitle from '~/components/admin/adminPageTitle';
import SlowLoading from '~/components/common/slowLoading';
import { Button } from '~/components/ui/button';
import { useAdminStats, useAdminChartStats } from '~/hooks/useAdmin';
import { useSlowLoading } from '~/hooks/useSlowLoading';
import AdminCharts from '~/pages/admin/dashboard/components/adminCharts';
import AdminStatCard, { AdminStatCardSkeleton } from '~/pages/admin/dashboard/components/adminStatCard';
import { buildAdminStatsCards, formatAdminCharts } from '~/pages/admin/dashboard/helpers';

// Trang Tổng quan quản trị UI 2.0 (Khuôn D): 4 ô số thật từ GET /admin/stats + 2 biểu đồ cột Recharts
export default function AdminDashboardPage() {
  const {
    data: stats,
    isLoading: statsLoading,
    isError: statsError,
    fetchStatus: statsFetchStatus,
    refetch: refetchStats,
  } = useAdminStats();
  const {
    data: chart,
    isLoading: chartLoading,
    isError: chartError,
    fetchStatus: chartFetchStatus,
    refetch: refetchChart,
  } = useAdminChartStats();

  const isSlow = useSlowLoading(statsLoading || chartLoading);
  const statsOffline = !statsLoading && !statsError && statsFetchStatus === 'paused' && !stats;
  const chartOffline = !chartLoading && !chartError && chartFetchStatus === 'paused' && !chart;

  const statCards = useMemo(() => buildAdminStatsCards(stats), [stats]);
  const { regByWeek, appByStatus } = useMemo(() => formatAdminCharts(chart), [chart]);

  return (
    <div className="mx-auto max-w-app space-y-6 p-4 sm:p-6 lg:p-10">
      <AdminPageTitle title="Tổng quan hệ thống" total={stats?.totalScholarships ?? 0} unit="học bổng đang quản lý" />

      {isSlow && <SlowLoading />}

      {statsOffline && (
        <div role="status" className="flex flex-wrap items-center justify-between gap-3 rounded-tile border border-dashed border-line bg-surface p-5 shadow-tile">
          <div className="flex items-center gap-3">
            <SignalSlashIcon className="size-6 shrink-0 text-fg-muted" aria-hidden="true" />
            <p className="text-ui font-medium text-heading">Đang chờ kết nối mạng để tải số liệu tổng quan.</p>
          </div>
          <Button type="button" variant="outline" size="sm" onClick={() => refetchStats()}>Thử lại</Button>
        </div>
      )}

      {statsError && (
        <div role="alert" className="flex flex-wrap items-center justify-between gap-3 rounded-tile border border-urgent-line bg-urgent-bg p-5 text-urgent-fg">
          <div className="flex items-center gap-3">
            <ExclamationCircleIcon className="size-6 shrink-0" aria-hidden="true" />
            <p className="text-ui font-medium">Không thể tải dữ liệu thống kê. Kiểm tra quyền quản trị hoặc thử lại.</p>
          </div>
          <Button type="button" variant="outline" size="sm" onClick={() => refetchStats()}>Thử lại</Button>
        </div>
      )}

      {!statsOffline && !statsError && (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {statsLoading
            ? Array.from({ length: 4 }, (_, i) => <AdminStatCardSkeleton key={i} />)
            : statCards.map((card) => <AdminStatCard key={card.key} {...card} />)}
        </div>
      )}

      <AdminCharts
        regByWeek={regByWeek}
        appByStatus={appByStatus}
        isLoading={chartLoading}
        isOffline={chartOffline}
        isError={chartError}
        onRetry={() => refetchChart()}
      />
    </div>
  );
}
