import { useMemo } from 'react';

import AdminPageTitle from '~/components/admin/adminPageTitle';
import SlowLoading from '~/components/common/slowLoading';
import { useAdminStats, useAdminChartStats } from '~/hooks/useAdmin';
import { useSlowLoading } from '~/hooks/useSlowLoading';
import AdminCharts from '~/pages/admin/dashboard/components/adminCharts';
import AdminStatCard, { AdminStatCardSkeleton } from '~/pages/admin/dashboard/components/adminStatCard';
import StatsNotice from '~/pages/admin/dashboard/components/statsNotice';
import { buildAdminStatsCards, formatAdminCharts } from '~/pages/admin/dashboard/helpers';
import { isQueryOffline } from '~/utils/queryStatus';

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
  const statsOffline = isQueryOffline({ isLoading: statsLoading, isError: statsError, fetchStatus: statsFetchStatus }, Boolean(stats));
  const chartOffline = isQueryOffline({ isLoading: chartLoading, isError: chartError, fetchStatus: chartFetchStatus }, Boolean(chart));

  const statCards = useMemo(() => buildAdminStatsCards(stats), [stats]);
  const { regByWeek, appByStatus } = useMemo(() => formatAdminCharts(chart), [chart]);

  return (
    <div className="mx-auto max-w-app space-y-6 p-4 sm:p-6 lg:p-10">
      <AdminPageTitle title="Tổng quan hệ thống" total={stats?.totalScholarships ?? 0} unit="học bổng đang quản lý" />

      {isSlow && <SlowLoading />}

      {(statsOffline || statsError) && <StatsNotice isOffline={statsOffline} onRetry={refetchStats} />}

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
