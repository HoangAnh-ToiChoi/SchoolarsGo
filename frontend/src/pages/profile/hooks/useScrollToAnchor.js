import { useEffect, useRef } from 'react';
import { useLocation } from 'react-router-dom';

// Router không tự cuộn tới #neo. Theo `key` để bấm lại cùng một link vẫn cuộn
export function useScrollToAnchor(anchor) {
  const ref = useRef(null);
  const { hash, key } = useLocation();

  useEffect(() => {
    if (hash === `#${anchor}`) ref.current?.scrollIntoView({ block: 'start' });
  }, [anchor, hash, key]);

  return ref;
}
