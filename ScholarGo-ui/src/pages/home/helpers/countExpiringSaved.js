import { getDeadlineInfo } from '~/utils/scholarship';

export const EXPIRING_SOON_DAYS = 7;

// Đếm số học bổng đã lưu sắp hết hạn trong vòng 7 ngày tới (0..7 ngày).
// Nhận `today` từ ngoài để giữ hàm thuần và dễ kiểm thử (R8, R9).
export function countExpiringSaved(savedItems, today = new Date()) {
  if (!Array.isArray(savedItems) || savedItems.length === 0) return 0;

  let count = 0;
  for (const item of savedItems) {
    const deadline = item?.scholarship?.deadline ?? item?.deadline;
    const { daysLeft } = getDeadlineInfo(deadline, today);
    if (daysLeft !== null && daysLeft >= 0 && daysLeft <= EXPIRING_SOON_DAYS) {
      count += 1;
    }
  }
  return count;
}
