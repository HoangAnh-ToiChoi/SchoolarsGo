// Dựng 4 ô số Tổng quan quản trị từ dữ liệu thật GET /admin/stats (không có số bịa)
export function buildAdminStatsCards(stats) {
  const newThisWeek = stats?.newUsersThisWeek ?? 0;
  const totalScholarships = stats?.totalScholarships ?? 0;
  const submitted = stats?.applicationsByStatus?.submitted ?? 0;
  const accepted = stats?.applicationsByStatus?.accepted ?? 0;

  return [
    {
      key: 'users',
      label: 'Người dùng',
      value: stats?.totalUsers ?? '—',
      note: newThisWeek > 0 ? `+${newThisWeek} tuần này` : 'Chưa có đăng ký mới tuần này',
      accent: false,
    },
    {
      key: 'activeScholarships',
      label: 'Học bổng đang mở',
      value: stats?.activeScholarships ?? '—',
      note: `Trên tổng ${totalScholarships} học bổng`,
      accent: false,
    },
    {
      key: 'applications',
      label: 'Đơn ứng tuyển',
      value: stats?.totalApplications ?? '—',
      note: `${submitted} đơn đã nộp`,
      accent: false,
    },
    {
      key: 'accepted',
      label: 'Đơn được nhận',
      value: accepted,
      note: 'Tổng số hồ sơ trúng tuyển',
      accent: true,
    },
  ];
}
