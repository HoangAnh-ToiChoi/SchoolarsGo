import { getDaysUntil } from './getDaysUntil';

export const URGENT_WEEK_DAYS = 7;

// Đếm số hạn sắp tới trong 7 ngày và tìm đơn nháp gấp nhất để đưa lên CTA đầu trang Tổng quan.
export function getDashboardHighlights({ upcomingDeadlines = [], applications = [], now = new Date() }) {
  const urgentWeekCount = upcomingDeadlines.filter((s) => {
    const days = getDaysUntil(s?.deadline, now);
    return Number.isFinite(days) && days >= 0 && days <= URGENT_WEEK_DAYS;
  }).length;

  const urgentDraft = applications
    .filter((app) => app?.status === 'draft' && app?.scholarship?.deadline)
    .map((app) => ({ app, days: getDaysUntil(app.scholarship.deadline, now) }))
    .filter((entry) => Number.isFinite(entry.days) && entry.days >= 0)
    .sort((a, b) => a.days - b.days)[0] ?? null;

  return {
    urgentWeekCount,
    urgentDraftApp: urgentDraft?.app ?? null,
    urgentDraftDays: urgentDraft?.days ?? null,
  };
}
