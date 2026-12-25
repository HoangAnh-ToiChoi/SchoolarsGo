import { useEffect, useState } from 'react';

import { TODAY_CHECK_MS } from '~/pages/chat/constants';
import { getVietnamToday } from '~/pages/chat/helpers';

/** Hôm nay giờ VN ('yyyy-MM-dd'), tự đổi khi qua ngày: tab mở qua đêm không còn ghi "Còn nhận hồ sơ" cho hạn đã hết. */
export function useVietnamToday() {
  const [today, setToday] = useState(() => getVietnamToday());

  useEffect(() => {
    // Cùng một ngày thì giá trị không đổi nên không vẽ lại
    const timer = setInterval(() => setToday(getVietnamToday()), TODAY_CHECK_MS);
    return () => clearInterval(timer);
  }, []);

  return today;
}
