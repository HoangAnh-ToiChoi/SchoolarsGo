import { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { useReducedMotion } from 'framer-motion';

import { buildLiftVariants, buildRevealVariants } from '../helpers';

// Thông tin chung cho mọi mảng. KHÔNG để màn đang chọn / hướng đi ở đây: đổi màn mà giá trị này đổi thì
// mọi mảng của cả 6 màn render lại đúng lúc cần mượt nhất. Hướng đi nằm trong tên biến thể của từng màn.
export const LiftContext = createContext({ viewportHeight: 800, reduceMotion: false, goTo: () => {}, next: () => {} });

// Màn chứa component này có đang được xem không (các màn khác vẫn nằm sẵn trong cây nhưng ẩn)
export const ScreenActiveContext = createContext(true);

export function useLiftValue({ goTo, next }) {
  const reduceMotion = useReducedMotion();
  const [viewportHeight, setViewportHeight] = useState(() => window.innerHeight);

  useEffect(() => {
    const onResize = () => setViewportHeight(window.innerHeight);
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  return useMemo(
    () => ({ viewportHeight, reduceMotion: Boolean(reduceMotion), goTo, next }),
    [viewportHeight, reduceMotion, goTo, next],
  );
}

// Biến thể bay cho một mảng theo thứ tự order
export function useLiftVariants(order) {
  const { viewportHeight, reduceMotion } = useContext(LiftContext);
  return useMemo(() => buildLiftVariants({ order, viewportHeight, reduceMotion }), [order, viewportHeight, reduceMotion]);
}

// Biến thể hiện lần lượt cho chi tiết bên trong một mảng
export function useRevealVariants({ after, step }) {
  const { reduceMotion } = useContext(LiftContext);
  return useMemo(() => buildRevealVariants({ after, step, reduceMotion }), [after, step, reduceMotion]);
}

export function useLift() {
  return useContext(LiftContext);
}

export function useScreenActive() {
  return useContext(ScreenActiveContext);
}
