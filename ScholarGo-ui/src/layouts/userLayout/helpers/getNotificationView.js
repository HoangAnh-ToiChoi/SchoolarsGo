import { MATCH_LEVEL, NOTIFICATION_TYPE } from '~/utils/constants';
import { formatDate } from '~/utils/format';
import { ROUTES } from '~/utils/routes';
import { getDeadlineLabel, scholarshipPath } from '~/utils/scholarship';
import { summarizeFilters } from '~/utils/scholarshipFilter';

const MAX_MATCH_REASONS = 3;

function normalizeReasons(reasons) {
  if (!Array.isArray(reasons)) return [];
  return reasons
    .map((reason) => (typeof reason === 'string' ? reason.trim() : ''))
    .filter(Boolean)
    .slice(0, MAX_MATCH_REASONS);
}

function getNewMatchText(alert) {
  const summary = summarizeFilters(alert?.filters);
  return summary ? `Học bổng mới khớp '${summary}'` : 'Học bổng mới khớp theo dõi của bạn';
}

// Mức 2 (hồ sơ) và 3 (thói quen) do hệ thống tự đoán: có lý do và nút "Không quan tâm"; mức 1 người dùng tự đặt bộ lọc
const GUESSED_TEXT = {
  [MATCH_LEVEL.profile]: 'Học bổng mới hợp với hồ sơ của bạn',
  [MATCH_LEVEL.interest]: 'Có thể bạn quan tâm',
};

function getNewMatchView({ scholarship, alert, match_level: matchLevel, match_reasons: matchReasons }) {
  const { hasDeadline } = getDeadlineLabel(scholarship.deadline);
  const deadlineText = hasDeadline ? `hạn ${formatDate(scholarship.deadline)}` : 'chưa công bố hạn nộp';
  const guessedText = GUESSED_TEXT[matchLevel];

  return {
    tone: 'brand',
    to: scholarshipPath(scholarship),
    strong: '',
    text: guessedText ?? getNewMatchText(alert),
    note: `${scholarship.title} · ${deadlineText}`,
    reasons: guessedText ? normalizeReasons(matchReasons) : [],
    dismissible: Boolean(guessedText),
  };
}

function getDeadlineView({ scholarship, application_id: applicationId, days_left: daysLeft }) {
  const { tone, notificationDesc } = getDeadlineLabel(daysLeft ?? scholarship.deadline);
  const source = applicationId ? 'Đơn đang chuẩn bị' : 'Học bổng đã lưu';
  return {
    tone,
    // Nhắc theo đơn nháp thì mở trang đơn; nhắc học bổng đã lưu thì mở trang học bổng
    to: applicationId ? ROUTES.applicationDetail(applicationId) : scholarshipPath(scholarship),
    strong: scholarship.title,
    text: notificationDesc,
    note: `${source} · hạn ${formatDate(scholarship.deadline)}`,
    reasons: [],
    dismissible: false,
  };
}

/** Nội dung một dòng trên chuông theo loại thông báo (nhắc hạn, khớp bộ lọc mức 1, hợp hồ sơ mức 2, thói quen mức 3). */
export function getNotificationView(item) {
  return item.type === NOTIFICATION_TYPE.newMatch ? getNewMatchView(item) : getDeadlineView(item);
}
