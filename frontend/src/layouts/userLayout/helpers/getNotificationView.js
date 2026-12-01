import { NOTIFICATION_TYPE } from '~/utils/constants';
import { formatDate } from '~/utils/format';
import { ROUTES } from '~/utils/routes';
import { getDeadlineLabel, scholarshipPath } from '~/utils/scholarship';
import { summarizeFilters } from '~/utils/scholarshipFilter';

function getNewMatchText(alert) {
  const summary = summarizeFilters(alert?.filters);
  return summary ? `Học bổng mới khớp '${summary}'` : 'Học bổng mới khớp theo dõi của bạn';
}

function getNewMatchView({ scholarship, alert }) {
  const { hasDeadline } = getDeadlineLabel(scholarship.deadline);
  const deadlineText = hasDeadline ? `hạn ${formatDate(scholarship.deadline)}` : 'chưa công bố hạn nộp';
  return {
    tone: 'brand',
    to: scholarshipPath(scholarship),
    strong: '',
    text: getNewMatchText(alert),
    note: `${scholarship.title} · ${deadlineText}`,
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
  };
}

/** Nội dung một dòng trên chuông theo loại thông báo. */
export function getNotificationView(item) {
  return item.type === NOTIFICATION_TYPE.newMatch ? getNewMatchView(item) : getDeadlineView(item);
}
