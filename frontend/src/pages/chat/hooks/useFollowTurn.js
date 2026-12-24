import { useEffect, useRef } from 'react';

/**
 * Cuộn khung tin nhắn theo lượt mới nhất mỗi khi `trigger` đổi, nhưng dừng khi câu hỏi (`data-role="user"`) chạm mép
 * trên: câu trả lời dài kèm thẻ nguồn mà cuộn hẳn xuống cuối thì người đọc mất phần đầu. `toEnd` = có thông báo cuối khung.
 */
export function useFollowTurn(trigger, toEnd) {
  const ref = useRef(null);
  const lastTop = useRef(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;

    const question = [...el.querySelectorAll('[data-role="user"]')].at(-1);
    const bottom = el.scrollHeight - el.clientHeight;
    const questionTop = question ? el.scrollTop + question.getBoundingClientRect().top - el.getBoundingClientRect().top : bottom;
    const top = Math.round(toEnd ? bottom : Math.min(bottom, questionTop));

    // Vị trí đích không đổi thì để yên, kẻo mỗi chữ mới lại giật khung khi người dùng đang tự cuộn
    if (top === lastTop.current) return;
    lastTop.current = top;
    el.scrollTop = top;
  }, [trigger, toEnd]);

  return ref;
}
