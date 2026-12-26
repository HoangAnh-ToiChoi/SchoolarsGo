import { LIFT_EASE, LIFT_TIMING, LIFT_TRAVEL } from '../constants';

// Biến thể cho chi tiết NẰM TRONG một mảng (dòng kết quả, bong bóng chat…): hiện lần lượt sau khi mảng cha trồi vào.
// Lúc bay đi thì giữ nguyên, mảng cha mang cả khối đi. after: order của mảng cha, step: thứ tự trong khối.
export function buildRevealVariants({ after, step, reduceMotion }) {
  const stay = { opacity: 1 };
  if (reduceMotion) return { hidden: stay, enterUp: stay, enterDown: stay, exitUp: stay, exitDown: stay };

  const from = `translate3d(0px, ${LIFT_TRAVEL.revealPx}px, 0px)`;
  const rest = 'translate3d(0px, 0px, 0px)';
  const delay = LIFT_TIMING.enterDelay + (after + 3 + step * 2) * LIFT_TIMING.stagger;
  const show = {
    transform: [from, rest],
    opacity: [0, 1],
    transition: { duration: LIFT_TIMING.enterFade, ease: LIFT_EASE.enter, delay },
  };

  return { hidden: { transform: from, opacity: 0 }, enterUp: show, enterDown: show, exitUp: stay, exitDown: stay };
}
