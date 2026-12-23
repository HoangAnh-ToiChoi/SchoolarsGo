import { DEMO_SCHOLARSHIPS } from '~/utils/demo/demoData';
import { ALERT_MAX_PER_USER, MATCH_LEVEL, NOTIFICATION_TYPE } from '~/utils/constants';
import { getDeadlineInfo } from '~/utils/scholarship';
import { pickUsedFilters, summarizeFilters } from '~/utils/scholarshipFilter';

// Theo dõi minh họa của bản demo, sửa tại chỗ trong phiên xem
let alerts = [
  { id: 'al1', filters: { degree: 'Master', country: 'Japan' }, enabled: true, created_at: new Date().toISOString() },
  { id: 'al2', filters: { coverage: 'Full', min_ielts: 6.5 }, enabled: false, created_at: new Date().toISOString() },
];

// d12: theo dõi đã xóa và chưa công bố hạn nộp; d6: thông báo mức 2 hợp hồ sơ kèm lý do (F18)
const NEW_MATCHES = [
  { scholarshipId: 'd5', alertId: 'al1', matchLevel: MATCH_LEVEL.filter, matchReasons: null },
  { scholarshipId: 'd12', alertId: null, matchLevel: MATCH_LEVEL.filter, matchReasons: null },
  {
    scholarshipId: 'd6',
    alertId: null,
    matchLevel: MATCH_LEVEL.profile,
    matchReasons: ['Đạt yêu cầu bậc Thạc sĩ và IELTS 6.5', 'Học bổng toàn phần phù hợp định hướng du học của bạn'],
  },
];

const copy = (alert) => ({ ...alert, filters: { ...alert.filters } });

/** Thông báo "học bổng mới khớp" (mức 1 bộ lọc và mức 2 hợp hồ sơ); theo dõi đã xóa thì alert = null như backend. */
export function demoNewMatches() {
  return NEW_MATCHES.map(({ scholarshipId, alertId, matchLevel, matchReasons }) => {
    const scholarship = DEMO_SCHOLARSHIPS.find((s) => s.id === scholarshipId);
    const alert = alerts.find((a) => a.id === alertId);
    return {
      id: `m-${scholarshipId}`,
      type: NOTIFICATION_TYPE.newMatch,
      match_level: matchLevel,
      match_reasons: matchReasons ? [...matchReasons] : null,
      scholarship,
      application_id: null,
      days_left: getDeadlineInfo(scholarship.deadline).daysLeft,
      alert: alert ? { id: alert.id, filters: { ...alert.filters } } : null,
    };
  });
}

function createAlert(body) {
  const filters = pickUsedFilters(body.filters ?? {});
  const summary = summarizeFilters(filters);

  if (!summary) return { status: 400, error: 'Chọn ít nhất một tiêu chí để theo dõi' };
  if (alerts.some((a) => summarizeFilters(a.filters) === summary)) return { status: 409, error: 'Bạn đã theo dõi bộ lọc này rồi.' };
  if (alerts.length >= ALERT_MAX_PER_USER) {
    return { status: 409, error: `Tối đa ${ALERT_MAX_PER_USER} theo dõi. Hãy xóa bớt rồi thử lại.` };
  }

  const alert = { id: `al${Date.now()}`, filters, enabled: true, created_at: new Date().toISOString() };
  alerts = [alert, ...alerts];

  return { data: copy(alert) };
}

function changeAlert(method, id, body) {
  const alert = alerts.find((a) => a.id === id);
  if (!alert) return { status: 404, error: 'Không tìm thấy theo dõi.' };

  if (method === 'DELETE') {
    alerts = alerts.filter((a) => a.id !== id);
    return { data: null };
  }

  alert.enabled = body.enabled;
  return { data: copy(alert) };
}

/** Giả lập /alerts. Không phải đường dẫn này → null. Lỗi → { status, error }, được → { data }. */
export function demoAlertResponse(method, url, body) {
  if (url === '/alerts' && method === 'GET') return { data: alerts.map(copy) };
  if (url === '/alerts' && method === 'POST') return createAlert(body);

  const id = url.match(/^\/alerts\/([\w-]+)$/)?.[1];
  return id && ['PATCH', 'DELETE'].includes(method) ? changeAlert(method, id, body) : null;
}
