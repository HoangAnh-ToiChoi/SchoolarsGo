import { DEMO_APPLICATIONS, DEMO_PROFILE, DEMO_SCHOLARSHIPS } from '~/utils/demo/demoData';
import { demoNewMatches } from '~/utils/demo/demoAlerts';
import { NOTIFICATION_TYPE } from '~/utils/constants';
import { getDeadlineInfo, sortByDeadline } from '~/utils/scholarship';

// Giả lập chuông + cài đặt kênh thông báo cho bản demo tĩnh (demoAdapter gọi)
const readNotificationIds = new Set();
const dismissedIds = new Set();
// Mặc định giống DEFAULT_PREFERENCES của ScholarGo-api
const preferences = { deadline: 'instant', filter: 'digest', profile: 'off', interest: 'digest' };

// Giả lập GET /notifications của backend: nhắc hạn ≤ 14 ngày cho học bổng đã lưu và đơn nháp
function demoNotifications(savedIds) {
  const drafts = DEMO_APPLICATIONS.filter((a) => a.status === 'draft').map((a) => ({ scholarship: a.scholarships, application_id: a.id }));
  const draftIds = new Set(drafts.map((d) => d.scholarship.id));
  const saved = DEMO_SCHOLARSHIPS.filter((s) => savedIds.has(s.id) && !draftIds.has(s.id)).map((s) => ({ scholarship: s, application_id: null }));

  const items = [...drafts, ...saved]
    .map((item) => ({ ...item, days_left: getDeadlineInfo(item.scholarship.deadline).daysLeft }))
    .filter((item) => item.days_left !== null && item.days_left >= 0 && item.days_left <= 14)
    .map((item) => ({ id: `n-${item.scholarship.id}`, type: NOTIFICATION_TYPE.deadline, alert: null, ...item }));
  const sorted = sortByDeadline(items, (n) => n.scholarship.deadline);
  const withReadState = (n) => ({ ...n, read_at: readNotificationIds.has(n.id) ? new Date().toISOString() : null });
  const deadlineOff = preferences.deadline === 'off';

  return [...demoNewMatches(), ...(deadlineOff ? [] : sorted)].filter((n) => !dismissedIds.has(n.id)).map(withReadState);
}

/** Trả { data, meta? } nếu là API thông báo, không thì null. */
export function demoNotificationResponse(method, url, body, savedIds) {
  if (method === 'GET' && url === '/notifications') {
    const data = demoNotifications(savedIds);
    return { data, meta: { unread: data.filter((n) => !n.read_at).length } };
  }
  if (method === 'PATCH' && url === '/notifications/readAll') {
    demoNotifications(savedIds).forEach((n) => readNotificationIds.add(n.id));
    return { data: null };
  }
  if (url === '/notifications/preferences') {
    if (method === 'PUT') Object.assign(preferences, body);
    return { data: { ...preferences, ai_consent: DEMO_PROFILE.ai_consent } };
  }

  const action = url.match(/^\/notifications\/([\w-]+)\/(open|dismiss)$/);
  if (method !== 'POST' || !action) return null;
  readNotificationIds.add(action[1]);
  if (action[2] === 'dismiss') dismissedIds.add(action[1]);
  return { data: { id: action[1] } };
}
