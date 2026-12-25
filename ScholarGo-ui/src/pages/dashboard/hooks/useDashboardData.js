import { useMemo } from 'react';

import { useProfile } from '~/hooks/useProfile';
import { useApplications } from '~/hooks/useApplication';
import { useSavedScholarships, useScholarships } from '~/hooks/useScholarship';
import { buildDashboardData, getDashboardHighlights } from '~/pages/dashboard/helpers';

// Bốn nguồn dữ liệu tải song song; "bây giờ" tính một lần cho cả trang (R8).
export function useDashboardData() {
  const profileQuery = useProfile();
  const appsQuery = useApplications();
  const savedQuery = useSavedScholarships();
  const scholarshipsQuery = useScholarships();

  const queries = [profileQuery, appsQuery, savedQuery, scholarshipsQuery];
  const isLoading = queries.some((q) => q.isLoading);
  const isError = queries.every((q) => q.isError);
  const isOffline = !isLoading && !isError && queries.some((q) => q.fetchStatus === 'paused') && !appsQuery.data && !savedQuery.data;

  const now = useMemo(() => new Date(), []);
  const dashboard = useMemo(
    () =>
      buildDashboardData({
        profile: profileQuery.data,
        applicationPage: appsQuery.data,
        saved: savedQuery.data,
        scholarshipPage: scholarshipsQuery.data,
        now,
      }),
    [profileQuery.data, appsQuery.data, savedQuery.data, scholarshipsQuery.data, now]
  );

  const highlights = useMemo(
    () =>
      getDashboardHighlights({
        upcomingDeadlines: dashboard.upcomingDeadlines,
        applications: dashboard.applications,
        now,
      }),
    [dashboard.upcomingDeadlines, dashboard.applications, now]
  );

  return {
    isLoading,
    isError,
    isOffline,
    refetch: () => queries.forEach((q) => q.refetch()),
    now,
    ...dashboard,
    ...highlights,
    cardStats: {
      ...dashboard.stats,
      urgentWeekCount: highlights.urgentWeekCount,
    },
  };
}
