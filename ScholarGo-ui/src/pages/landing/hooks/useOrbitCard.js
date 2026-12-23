import { useRef } from 'react';
import { useAnimationFrame, useMotionValue, useReducedMotion } from 'framer-motion';

import { ORBIT_HOVER_SCALE, ORBIT_PERSPECTIVE, ORBIT_TURN_DEG } from '../constants';
import { getOrbitAppearance, getOrbitPosition } from '../helpers';

// Chạy một thẻ trên quỹ đạo: mỗi khung hình chỉ ghi motion value (transform, opacity, filter),
// không setState. requestAnimationFrame tự dừng khi tab bị ẩn.
// Rê chuột / focus vào thẻ: đồng hồ của thẻ đứng lại và thẻ nổi lên. Tắt chuyển động: đứng ở vị trí t = 0.
export function useOrbitCard(orbit, layoutRef) {
  const reduceMotion = useReducedMotion();
  const x = useMotionValue(0);
  const y = useMotionValue(0);
  const scale = useMotionValue(1);
  const opacity = useMotionValue(0);
  const zIndex = useMotionValue(0);
  const rotateY = useMotionValue(0);
  const filter = useMotionValue('none');
  const clock = useRef({ offset: 0, frozenAt: null, hovered: false });

  const draw = (t) => {
    const { hovered } = clock.current;
    const position = getOrbitPosition(orbit, t);
    const look = getOrbitAppearance(position, layoutRef.current);
    x.set(look.x);
    y.set(look.y);
    scale.set(hovered ? ORBIT_HOVER_SCALE : look.scale);
    opacity.set(hovered ? 1 : look.opacity);
    zIndex.set(hovered ? 40 : look.front ? 20 : 0);
    rotateY.set(hovered ? 0 : position.heading * ORBIT_TURN_DEG);
    filter.set(hovered ? 'none' : `blur(${look.blur.toFixed(2)}px) brightness(${look.brightness.toFixed(3)})`);
  };

  useAnimationFrame((ms) => {
    if (reduceMotion) return draw(0);
    const seconds = ms / 1000;
    const state = clock.current;
    if (state.hovered) {
      if (state.frozenAt === null) state.frozenAt = seconds;
      return draw(state.frozenAt - state.offset);
    }
    if (state.frozenAt !== null) {
      state.offset += seconds - state.frozenAt;
      state.frozenAt = null;
    }
    return draw(seconds - state.offset);
  });

  const hold = () => { clock.current.hovered = true; };
  const release = () => { clock.current.hovered = false; };

  return {
    style: { x, y, scale, opacity, zIndex, rotateY, filter, rotate: orbit.cardRotate, transformPerspective: ORBIT_PERSPECTIVE },
    handlers: { onPointerEnter: hold, onPointerLeave: release, onFocus: hold, onBlur: release },
  };
}
