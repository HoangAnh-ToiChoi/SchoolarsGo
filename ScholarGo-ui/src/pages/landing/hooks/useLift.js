import { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { useReducedMotion } from 'framer-motion';

import { buildLiftVariants } from '../helpers';

// Thông tin chung cho mọi mảng đang bay: hướng đi, chiều cao khung nhìn, có tắt chuyển động không.
// Màn cũ đang bay ra vẫn nằm trong Provider nên đọc được hướng mới nhất.
export const LiftContext = createContext({ direction: 1, viewportHeight: 800, reduceMotion: false, goTo: () => {} });

export function useLiftValue({ direction, goTo, next }) {
  const reduceMotion = useReducedMotion();
  const [viewportHeight, setViewportHeight] = useState(() => window.innerHeight);

  useEffect(() => {
    const onResize = () => setViewportHeight(window.innerHeight);
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  return useMemo(
    () => ({ direction, viewportHeight, reduceMotion: Boolean(reduceMotion), goTo, next }),
    [direction, viewportHeight, reduceMotion, goTo, next],
  );
}

// Biến thể bay cho một mảng theo thứ tự order
export function useLiftVariants(order) {
  const { direction, viewportHeight, reduceMotion } = useContext(LiftContext);
  return buildLiftVariants({ order, direction, viewportHeight, reduceMotion });
}

export function useLift() {
  return useContext(LiftContext);
}
