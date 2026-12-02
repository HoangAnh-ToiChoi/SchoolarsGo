import { useEffect, useRef } from 'react';
import { useLocation } from 'react-router-dom';

// Router không tự cuộn tới #neo. Theo `key` để bấm lại cùng một link vẫn cuộn,
// theo `isSettled` để cuộn lại khi phần phía trên tải xong và đẩy mục này xuống
export function useScrollToAnchor(anchor, isSettled) {
  const ref = useRef(null);
  const { hash, key } = useLocation();

  useEffect(() => {
    if (hash === `#${anchor}`) ref.current?.scrollIntoView({ block: 'start' });
  }, [anchor, hash, key, isSettled]);

  return ref;
}
