import { ADMIN_APP_STATUS_LABELS } from '../constants';

// Chuyển dữ liệu biểu đồ từ GET /admin/stats/chart sang mảng gọn cho Recharts
export function formatAdminCharts(chart, labels = ADMIN_APP_STATUS_LABELS) {
  const regByWeek = (chart?.userRegistrationsByWeek ?? []).map((row) => ({
    week: row.week,
    count: Number.parseInt(row.count, 10) || 0,
  }));

  const appByStatus = (chart?.applicationsByStatus ?? []).map((row) => ({
    name: labels[row.status] || row.status,
    value: Number.parseInt(row.count, 10) || 0,
    status: row.status,
  }));

  return { regByWeek, appByStatus };
}
