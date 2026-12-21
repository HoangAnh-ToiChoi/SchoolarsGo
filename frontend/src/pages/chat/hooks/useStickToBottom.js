import { useEffect, useRef } from 'react';

/** Cuộn khung tin nhắn xuống cuối mỗi khi `trigger` đổi (tin mới, chữ đang nối dần). */
export function useStickToBottom(trigger) {
  const ref = useRef(null);

  useEffect(() => {
    const el = ref.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [trigger]);

  return ref;
}
