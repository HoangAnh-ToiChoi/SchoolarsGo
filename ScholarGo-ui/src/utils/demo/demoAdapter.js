import {
  DEMO_APPLICATIONS,
  DEMO_DOCUMENTS,
  DEMO_PROFILE,
  DEMO_SCHOLARSHIPS,
  DEMO_USER,
} from '~/utils/demo/demoData';
import { demoAlertResponse, demoNewMatches } from '~/utils/demo/demoAlerts';
import { evaluateDemoEligibility } from '~/utils/demo/evaluateDemoEligibility';
import { NOTIFICATION_TYPE } from '~/utils/constants';
import { getDeadlineInfo, sortByDeadline } from '~/utils/scholarship';
import { buildDemoRecommendations } from '~/utils/demo/demoRecommend';
import { buildDemoSimilarScholarships } from '~/utils/demo/demoSimilar';
import { filterDemoScholarships } from '~/utils/demo/filterDemoScholarships';

// Axios adapter giả lập API cho bản demo tĩnh. Chỉ dùng khi VITE_DEMO_MODE=true.
// Dữ liệu sửa tại chỗ nên luôn trả bản sao: trả lại cùng một đối tượng thì React Query coi như không đổi.
const savedIds = new Set(['d1', 'd2', 'd3', 'd5']);
const readNotificationIds = new Set();

// Giả lập GET /notifications của backend: nhắc hạn ≤ 14 ngày cho học bổng đã lưu và đơn nháp
function demoNotifications() {
  const drafts = DEMO_APPLICATIONS.filter((a) => a.status === 'draft').map((a) => ({ scholarship: a.scholarships, application_id: a.id }));
  const draftIds = new Set(drafts.map((d) => d.scholarship.id));
  const saved = DEMO_SCHOLARSHIPS.filter((s) => savedIds.has(s.id) && !draftIds.has(s.id)).map((s) => ({ scholarship: s, application_id: null }));

  const items = [...drafts, ...saved]
    .map((item) => ({ ...item, days_left: getDeadlineInfo(item.scholarship.deadline).daysLeft }))
    .filter((item) => item.days_left !== null && item.days_left >= 0 && item.days_left <= 14)
    .map((item) => ({ id: `n-${item.scholarship.id}`, type: NOTIFICATION_TYPE.deadline, alert: null, ...item }));
  const sorted = sortByDeadline(items, (n) => n.scholarship.deadline);
  const withReadState = (n) => ({ ...n, read_at: readNotificationIds.has(n.id) ? new Date().toISOString() : null });

  return [...demoNewMatches(), ...sorted].map(withReadState);
}

// Giả lập độ trễ mạng. Thêm ?demoDelay=7000 vào URL để xem trạng thái tải chậm (> 5 giây).
const DELAY_MS = Number(new URLSearchParams(window.location.search).get('demoDelay')) || 600;
const wait = () => new Promise((resolve) => setTimeout(resolve, DELAY_MS));

const ok = (config, data) => wait().then(() => ({ data, status: 200, statusText: 'OK', headers: {}, config }));
const fail = (config, message, status = 503) =>
  Promise.reject(Object.assign(new Error(message), { config, response: { status, data: { message } } }));

// Tải tệp gửi FormData, không phải JSON
const parseBody = (data) => (typeof data === 'string' ? JSON.parse(data) : {});

export function demoAdapter(config) {
  const method = config.method.toUpperCase();
  const url = config.url.replace(/^\/+/, '/');
  const params = config.params ?? {};

  if (method === 'GET' && url === '/scholarships') {
    let items = filterDemoScholarships(DEMO_SCHOLARSHIPS, params);
    // Học bổng chưa công bố hạn nộp xếp cuối
    const time = (s) => (s.deadline ? new Date(s.deadline).getTime() : Infinity);
    items = [...items].sort((a, b) => time(a) - time(b) || 0);

    // Phân trang giống backend: page bắt đầu từ 1, limit mặc định 20
    const limit = Number(params.limit) || 20;
    const totalPages = Math.max(1, Math.ceil(items.length / limit));
    const page = Math.min(Math.max(1, Number(params.page) || 1), totalPages);
    const data = items.slice((page - 1) * limit, page * limit);
    return ok(config, { success: true, data, meta: { page, limit, total: items.length, totalPages } });
  }

  if (method === 'GET' && url === '/scholarships/countries') {
    const countries = [...new Set(DEMO_SCHOLARSHIPS.map((s) => s.country))].sort();
    return ok(config, { success: true, data: countries });
  }

  const eligibility = url.match(/^\/scholarships\/([\w-]+)\/eligibility$/);
  if (method === 'GET' && eligibility) {
    const item = DEMO_SCHOLARSHIPS.find((s) => s.id === eligibility[1]);
    if (!item) return fail(config, 'Không tìm thấy học bổng', 404);
    return ok(config, { success: true, data: evaluateDemoEligibility(DEMO_PROFILE, item) });
  }

  const similar = url.match(/^\/scholarships\/([\w-]+)\/similar$/);
  if (method === 'GET' && similar) {
    const item = DEMO_SCHOLARSHIPS.find((s) => s.id === similar[1]);
    if (!item) return fail(config, 'Không tìm thấy học bổng', 404);
    return ok(config, { success: true, data: buildDemoSimilarScholarships(item, DEMO_SCHOLARSHIPS), meta: { source: 'rules' } });
  }

  const detail = url.match(/^\/scholarships\/([\w-]+)$/);
  if (method === 'GET' && detail) {
    const item = DEMO_SCHOLARSHIPS.find((s) => s.slug === detail[1] || s.id === detail[1]);
    return item ? ok(config, { success: true, data: item }) : fail(config, 'Không tìm thấy học bổng', 404);
  }

  if (method === 'GET' && url === '/saved') {
    const data = DEMO_SCHOLARSHIPS.filter((s) => savedIds.has(s.id)).map((s) => ({ id: `saved-${s.id}`, scholarship_id: s.id, scholarship: s }));
    return ok(config, { success: true, data });
  }

  const saved = url.match(/^\/saved\/([\w-]+)$/);
  if (saved && (method === 'POST' || method === 'DELETE')) {
    if (method === 'POST') savedIds.add(saved[1]);
    else savedIds.delete(saved[1]);
    return ok(config, { success: true });
  }

  if (method === 'GET' && url === '/applications') {
    return ok(config, { success: true, data: DEMO_APPLICATIONS.map((a) => ({ ...a })), meta: { page: 1, limit: 50, total: DEMO_APPLICATIONS.length } });
  }

  const application = url.match(/^\/applications\/([\w-]+)$/);
  if (method === 'GET' && application) {
    const item = DEMO_APPLICATIONS.find((a) => a.id === application[1]);
    return item ? ok(config, { success: true, data: { ...item } }) : fail(config, 'Không tìm thấy đơn', 404);
  }

  if (method === 'PATCH' && application) {
    const item = DEMO_APPLICATIONS.find((a) => a.id === application[1]);
    if (!item) return fail(config, 'Không tìm thấy đơn', 404);

    const body = JSON.parse(config.data || '{}');
    // Giống backend: nộp đơn thì ghi ngày nộp
    if (item.status === 'draft' && body.status === 'submitted') item.applied_at = new Date().toISOString();
    ['status', 'notes', 'checklist', 'documents_used'].forEach((key) => {
      if (body[key] !== undefined) item[key] = body[key];
    });
    return ok(config, { success: true, data: { ...item } });
  }

  if (method === 'DELETE' && application) {
    const index = DEMO_APPLICATIONS.findIndex((a) => a.id === application[1]);
    if (index >= 0) DEMO_APPLICATIONS.splice(index, 1);
    return ok(config, { success: true, data: { deleted: true } });
  }

  if (method === 'GET' && url === '/documents') return ok(config, { success: true, data: [...DEMO_DOCUMENTS] });

  if (method === 'POST' && url === '/documents/upload') {
    // Bản demo không có nơi lưu tệp: chỉ ghi lại tên và dung lượng
    const file = config.data.get('file');
    const doc = { id: `doc${Date.now()}`, type: config.data.get('type'), file_name: file.name, file_url: null, file_size: file.size, created_at: new Date().toISOString() };
    DEMO_DOCUMENTS.unshift(doc);
    return ok(config, { success: true, data: doc });
  }

  if (method === 'GET' && url === '/notifications') {
    const data = demoNotifications();
    return ok(config, { success: true, data, meta: { unread: data.filter((n) => !n.read_at).length } });
  }

  if (method === 'PATCH' && url === '/notifications/readAll') {
    demoNotifications().forEach((n) => readNotificationIds.add(n.id));
    return ok(config, { success: true });
  }

  const notification = url.match(/^\/notifications\/([\w-]+)\/read$/);
  if (method === 'PATCH' && notification) {
    readNotificationIds.add(notification[1]);
    return ok(config, { success: true });
  }

  const alertResult = demoAlertResponse(method, url, parseBody(config.data));
  if (alertResult?.error) return fail(config, alertResult.error, alertResult.status);
  if (alertResult) return ok(config, { success: true, data: alertResult.data });

  if (method === 'POST' && url === '/recommend') {
    const body = parseBody(config.data);
    const data = buildDemoRecommendations(DEMO_PROFILE, DEMO_SCHOLARSHIPS, Number(body.top_n) || 10);
    return ok(config, { success: true, data, meta: { source: 'rules' } });
  }

  if (method === 'GET' && url === '/profile') return ok(config, { success: true, data: { ...DEMO_PROFILE } });
  if (method === 'PUT' && url === '/profile') {
    Object.assign(DEMO_PROFILE, parseBody(config.data));
    return ok(config, { success: true, data: { ...DEMO_PROFILE } });
  }
  if (method === 'POST' && url === '/profile/cv') {
    const extracted = {
      gpa: 3.65,
      certificates: [{ type: 'IELTS', score: 7.5 }],
      birth_year: 2001,
      current_degree: 'Bachelor',
      major: 'Computer Science',
      experience: '1 năm thực tập phát triển phần mềm',
      fields: ['Computer Science', 'Data Science'],
      skills: ['Python', 'Machine Learning', 'React'],
    };
    const { fields, skills, ...profileFields } = extracted;
    Object.assign(DEMO_PROFILE, profileFields, { cv_fields: fields, cv_skills: skills, cv_updated_at: new Date().toISOString() });
    return ok(config, { success: true, data: { profile: { ...DEMO_PROFILE }, extracted } });
  }
  // Bản demo không cá nhân hóa: trang Khám phá hiện danh sách thường
  if (method === 'GET' && url === '/forYou') return ok(config, { success: true, data: [], meta: { has_cv: false, total: 0 } });
  if (method === 'POST' && url === '/interactions/views') return ok(config, { success: true, data: null });
  // Khôi phục phiên lúc mở app; thiếu thì bản demo tự đăng xuất ngay
  if (method === 'GET' && url === '/auth/me') return ok(config, { success: true, data: DEMO_USER });
  if (method === 'POST' && url === '/auth/logout') return ok(config, { success: true });

  return fail(config, 'Bản demo chưa kết nối máy chủ, tính năng này tạm chưa dùng được');
}
