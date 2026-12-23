import { addDays, startOfDay } from 'date-fns';

import { UPCOMING_LIMIT, UPCOMING_WINDOW_DAYS } from '../constants';

// Tham số API: học bổng còn hạn, hạn rơi vào 30 ngày tới
export function buildUpcomingParams(today = new Date()) {
  // Làm tròn về đầu ngày để khóa cache (queryKey) không đổi mỗi lần render
  const from = startOfDay(today);
  const until = addDays(from, UPCOMING_WINDOW_DAYS);
  return {
    deadline_from: from.toISOString(),
    deadline_to: until.toISOString(),
    limit: UPCOMING_LIMIT,
  };
}
