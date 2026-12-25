import { useEffect, useState } from 'react';

// Đếm ngược từng giây từ `seconds` về 0. `resetKey` đổi (lần đăng nhập mới) thì đếm lại từ đầu.
export function useRetryCountdown(seconds, resetKey) {
  const [remaining, setRemaining] = useState(seconds);

  useEffect(() => {
    setRemaining(seconds);
    if (seconds <= 0) return undefined;

    const timer = setInterval(() => setRemaining(value => Math.max(value - 1, 0)), 1000);
    return () => clearInterval(timer);
  }, [seconds, resetKey]);

  return remaining;
}
