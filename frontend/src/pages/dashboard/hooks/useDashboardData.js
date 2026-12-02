import { useProfile } from '~/hooks/useProfile';
import { useApplications } from '~/hooks/useApplication';
import { useSavedScholarships, useScholarships } from '~/hooks/useScholarship';
import { buildDashboardData } from '~/pages/dashboard/helpers';

// Bốn nguồn dữ liệu tải song song; "bây giờ" tính một lần cho cả trang
export function useDashboardData() {
  const { data: profile, isLoading: profileLoading } = useProfile();
  const { data: applicationPage, isLoading: appsLoading } = useApplications();
  const { data: saved, isLoading: savedLoading } = useSavedScholarships();
  const { data: scholarshipPage, isLoading: scholarshipsLoading } = useScholarships();

  const now = new Date();
  const dashboard = buildDashboardData({ profile, applicationPage, saved, scholarshipPage, now });

  return {
    isLoading: profileLoading || appsLoading || savedLoading || scholarshipsLoading,
    now,
    ...dashboard,
  };
}
