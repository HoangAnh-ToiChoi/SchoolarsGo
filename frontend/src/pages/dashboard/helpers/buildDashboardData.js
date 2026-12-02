import { countByStatus } from './countByStatus';
import { getRecentApplications } from './getRecentApplications';
import { getUpcomingDeadlines } from './getUpcomingDeadlines';
import { getProfileCompletion } from '~/utils/profileCompletion';

/**
 * Dựng số liệu dashboard từ dữ liệu các hook (đã bỏ vỏ response, xem utils/apiPayload.js):
 * profile = object, saved = mảng, applicationPage / scholarshipPage = { items, meta }.
 * Tổng số đơn lấy từ meta.total vì danh sách chỉ là một trang.
 */
export function buildDashboardData({ profile, applicationPage, saved, scholarshipPage, now }) {
  const applications = applicationPage?.items ?? [];
  const scholarships = scholarshipPage?.items ?? [];
  const upcomingDeadlines = getUpcomingDeadlines(scholarships, now);
  const totalApps = applicationPage?.meta?.total ?? applications.length;
  const { percent: completion } = getProfileCompletion(profile);

  return {
    applications,
    statusCounts: countByStatus(applications),
    recentApplications: getRecentApplications(applications),
    upcomingDeadlines,
    stats: {
      totalApps,
      savedCount: saved?.length ?? 0,
      completion: `${completion}%`,
      upcomingCount: upcomingDeadlines.length,
    },
  };
}
