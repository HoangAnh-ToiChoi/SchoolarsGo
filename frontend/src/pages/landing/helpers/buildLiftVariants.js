import { LIFT_EASE, LIFT_TIMING, LIFT_TRAVEL } from '../constants';

// Biến thể chuyển động cho một mảng của màn (tiêu đề, nút, thẻ demo…).
// order: thứ tự bay (nhỏ bay trước). direction: 1 đi xuống, -1 đi ngược. viewportHeight: px khung nhìn.
// Bay ra: dịch hẳn khỏi mép (lên khi đi xuống, xuống khi đi ngược), nghiêng xen kẽ trái/phải, mờ về 0.
// Trồi vào: từ phía ngược lại một đoạn ngắn, rõ dần, giảm tốc mượt. Chỉ dùng transform + opacity.
export function buildLiftVariants({ order, direction, viewportHeight, reduceMotion }) {
  if (reduceMotion) {
    const fade = { duration: LIFT_TIMING.reduced };
    return {
      initial: { opacity: 0 },
      center: { opacity: 1, transition: fade },
      exit: { opacity: 0, transition: fade },
    };
  }

  const tilt = (order % 2 === 0 ? -1 : 1) * LIFT_TRAVEL.tiltDeg;
  const travel = viewportHeight * LIFT_TRAVEL.exitVh;

  return {
    initial: { y: direction * LIFT_TRAVEL.enterPx, opacity: 0, rotate: 0 },
    center: {
      y: 0,
      opacity: 1,
      rotate: 0,
      transition: { duration: LIFT_TIMING.enter, ease: LIFT_EASE.enter, delay: LIFT_TIMING.enterDelay + order * LIFT_TIMING.stagger },
    },
    exit: {
      y: -direction * travel,
      opacity: 0,
      rotate: tilt * direction,
      transition: { duration: LIFT_TIMING.exit, ease: LIFT_EASE.exit, delay: Math.min(order * LIFT_TIMING.stagger, LIFT_TIMING.exitDelayMax) },
    },
  };
}
