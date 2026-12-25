import { APPLICATION_STATUS_LABELS } from '~/utils/applicationStatus';
import { formatDate } from '~/utils/format';
import { COUNTRY_LABELS, labelOf } from '~/utils/scholarship';

const toDayLabel = (date) => formatDate(date, 'dd/MM');

/** Đổi số liệu GET /api/stats/charts sang { label, value } cho biểu đồ. Tuần ghi bằng ngày thứ Hai. */
export function formatCharts(charts) {
  return {
    users: charts.usersByWeek.map((row) => ({ label: toDayLabel(row.week), value: row.count })),
    statuses: charts.applicationsByStatus.map((row) => ({ label: labelOf(APPLICATION_STATUS_LABELS, row.status), value: row.count })),
    countries: charts.scholarshipsByCountry.map((row) => ({ label: labelOf(COUNTRY_LABELS, row.country) ?? 'Khác', value: row.count })),
    views: charts.viewsByDay.map((row) => ({ label: toDayLabel(row.day), value: row.count })),
    ingestion: charts.ingestionByWeek.map((row) => ({ label: toDayLabel(row.week), inserted: row.inserted, updated: row.updated })),
  };
}
