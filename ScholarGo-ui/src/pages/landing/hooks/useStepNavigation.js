import { useCallback, useEffect, useRef, useState } from 'react';

import { LIFT_KEYS, LIFT_TIMING, SCREEN_MOTION, SWIPE_STEP_PX, WHEEL_STEP_PX } from '../constants';
import { liftDirection, stepIndex } from '../helpers';

const TYPING_TAGS = new Set(['INPUT', 'TEXTAREA', 'SELECT', 'BUTTON']);

// Chỉ đổi nhãn của màn rời đi và màn đi vào; bốn màn còn lại giữ nguyên nhãn nên không phải render lại
function moveScreens(motions, from, to) {
  const goesDown = liftDirection(from, to) === 1;
  return motions.map((motion, i) => {
    if (i === from) return goesDown ? SCREEN_MOTION.exitUp : SCREEN_MOTION.exitDown;
    if (i === to) return goesDown ? SCREEN_MOTION.enterUp : SCREEN_MOTION.enterDown;
    return motion;
  });
}

function startScreens(count) {
  return Array.from({ length: count }, (_, i) => (i === 0 ? SCREEN_MOTION.enterUp : SCREEN_MOTION.hidden));
}

// Điều khiển landing theo nhịp: mỗi lần lăn chuột / vuốt trackpad / vuốt điện thoại / bấm phím đi đúng 1 màn.
// Sau mỗi nhịp khóa lockMs; quán tính trackpad vẫn bắn sự kiện sau khi tay rời nên khóa chỉ mở khi
// sự kiện lăn đã ngừng idleMs (không thì một cú vuốt mạnh nhảy 2–3 màn).
export function useStepNavigation(count) {
  const [state, setState] = useState(() => ({ index: 0, motions: startScreens(count) }));
  const indexRef = useRef(0);
  const lockUntil = useRef(0);
  const wheelSum = useRef(0);
  const touchStartY = useRef(null);

  const goTo = useCallback(
    (target) => {
      const from = indexRef.current;
      const to = Math.min(count - 1, Math.max(0, target));
      if (to === from || performance.now() < lockUntil.current) return;

      indexRef.current = to;
      lockUntil.current = performance.now() + LIFT_TIMING.lockMs;
      setState((current) => ({ index: to, motions: moveScreens(current.motions, from, to) }));
    },
    [count],
  );

  const step = useCallback((delta) => goTo(stepIndex(indexRef.current, delta, count)), [count, goTo]);
  const next = useCallback(() => step(1), [step]);

  useEffect(() => {
    function onWheel(event) {
      event.preventDefault();
      const now = performance.now();
      if (now < lockUntil.current) {
        lockUntil.current = Math.max(lockUntil.current, now + LIFT_TIMING.idleMs);
        wheelSum.current = 0;
        return;
      }
      wheelSum.current += event.deltaY;
      if (Math.abs(wheelSum.current) < WHEEL_STEP_PX) return;

      const delta = Math.sign(wheelSum.current);
      wheelSum.current = 0;
      step(delta);
    }

    function onTouchStart(event) {
      touchStartY.current = event.touches[0].clientY;
    }

    // Chặn kéo trang mặc định (kéo để tải lại, nảy trang) vì landing không cuộn thật
    function onTouchMove(event) {
      if (touchStartY.current !== null) event.preventDefault();
    }

    function onTouchEnd(event) {
      if (touchStartY.current === null) return;
      const distance = touchStartY.current - event.changedTouches[0].clientY;
      touchStartY.current = null;
      if (Math.abs(distance) >= SWIPE_STEP_PX) step(Math.sign(distance));
    }

    function onKeyDown(event) {
      if (event.altKey || event.ctrlKey || event.metaKey || TYPING_TAGS.has(event.target.tagName)) return;

      if (LIFT_KEYS.next.includes(event.key)) step(1);
      else if (LIFT_KEYS.prev.includes(event.key)) step(-1);
      else if (LIFT_KEYS.first.includes(event.key)) goTo(0);
      else if (LIFT_KEYS.last.includes(event.key)) goTo(count - 1);
      else return;
      event.preventDefault();
    }

    window.addEventListener('wheel', onWheel, { passive: false });
    window.addEventListener('touchstart', onTouchStart, { passive: true });
    window.addEventListener('touchmove', onTouchMove, { passive: false });
    window.addEventListener('touchend', onTouchEnd, { passive: true });
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('wheel', onWheel);
      window.removeEventListener('touchstart', onTouchStart);
      window.removeEventListener('touchmove', onTouchMove);
      window.removeEventListener('touchend', onTouchEnd);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [count, goTo, step]);

  return { index: state.index, motions: state.motions, goTo, next };
}
