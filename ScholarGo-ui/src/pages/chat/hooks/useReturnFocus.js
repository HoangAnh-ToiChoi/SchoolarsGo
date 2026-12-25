import { useEffect, useRef } from 'react';

import { canTakeFocus } from '~/pages/chat/helpers';

const MOUSE_QUERY = '(hover: hover) and (pointer: fine)';

/** Câu trả lời vừa chạy xong thì đưa con trỏ về ô nhập; những lúc không được làm vậy xem canTakeFocus. */
export function useReturnFocus(isStreaming) {
  const formRef = useRef(null);
  const inputRef = useRef(null);
  const wasStreaming = useRef(false);

  useEffect(() => {
    const isFinished = wasStreaming.current && !isStreaming;
    wasStreaming.current = isStreaming;
    if (!isFinished) return;

    const { body, activeElement } = document;
    const hasMouse = window.matchMedia(MOUSE_QUERY).matches;
    const isSelecting = document.getSelection()?.type === 'Range';
    if (canTakeFocus({ hasMouse, isSelecting, body, activeElement }, formRef.current)) inputRef.current.focus({ preventScroll: true });
  }, [isStreaming]);

  return { formRef, inputRef };
}
