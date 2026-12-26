import { startTransition, useEffect, useState } from 'react';

const FIRST_WAIT_MS = 600;
const IDLE_TIMEOUT_MS = 1500;

function whenIdle(run) {
  if ('requestIdleCallback' in window) {
    const id = window.requestIdleCallback(run, { timeout: IDLE_TIMEOUT_MS });
    return () => window.cancelIdleCallback(id);
  }
  const id = setTimeout(run, 100);
  return () => clearTimeout(id);
}

// Dựng sẵn các màn sau, mỗi lần máy rảnh một màn: tới lúc cuộn thì chỉ còn việc bay, không phải dựng.
// Trả về số màn (tính từ đầu) đã được phép dựng.
export function useReadyScreens(count) {
  const [ready, setReady] = useState(1);

  useEffect(() => {
    if (ready >= count) return undefined;

    let cancelIdle = () => {};
    const grow = () => startTransition(() => setReady((current) => current + 1));
    const timer = setTimeout(() => { cancelIdle = whenIdle(grow); }, ready === 1 ? FIRST_WAIT_MS : 0);
    return () => {
      clearTimeout(timer);
      cancelIdle();
    };
  }, [ready, count]);

  return ready;
}
