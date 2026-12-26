import { useEffect, useRef, useState } from 'react';
import toast from 'react-hot-toast';

import { COPY_FAILED_MESSAGE, COPY_RESET_MS } from '~/pages/chat/constants';

/** Chép chữ vào clipboard; `copied` bật trong COPY_RESET_MS kể từ lần chép thành công gần nhất. */
export function useCopyText() {
  const [copied, setCopied] = useState(false);
  const timerRef = useRef(null);

  useEffect(() => () => clearTimeout(timerRef.current), []);

  async function copy(text) {
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      // Trang không phải https (không có clipboard) hoặc trình duyệt từ chối quyền
      toast.error(COPY_FAILED_MESSAGE);
      return;
    }
    setCopied(true);
    clearTimeout(timerRef.current);
    timerRef.current = setTimeout(() => setCopied(false), COPY_RESET_MS);
  }

  return { copied, copy };
}
