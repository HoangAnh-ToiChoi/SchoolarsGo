import { getDeadlineInfo, sortByDeadline } from '~/utils/scholarship';

export const SAVED_URGENT_DAYS = 7;

// Tách học bổng đã lưu thành 2 nhóm "Còn hạn" và "Đã hết hạn", đồng thời đếm số học bổng hết hạn trong 7 ngày tới.
export function partitionSavedScholarships(savedItems, today = new Date()) {
  const scholarships = (Array.isArray(savedItems) ? savedItems : [])
    .map((item) => item?.scholarship ?? item)
    .filter((s) => Boolean(s?.id));

  const active = [];
  const expired = [];
  let expiringWeekCount = 0;

  for (const s of scholarships) {
    const { daysLeft } = getDeadlineInfo(s.deadline, today);
    if (daysLeft !== null && daysLeft < 0) {
      expired.push(s);
    } else {
      active.push(s);
      if (daysLeft !== null && daysLeft <= SAVED_URGENT_DAYS) expiringWeekCount += 1;
    }
  }

  return {
    active: sortByDeadline(active),
    expired: sortByDeadline(expired),
    expiringWeekCount,
    total: scholarships.length,
  };
}
