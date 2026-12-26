import { LIFT_EASE, LIFT_TIMING, LIFT_TRAVEL } from '../constants';

// Ghi cả chuỗi transform (không dùng y / rotate / scale rời): trình duyệt tự chạy chuỗi này trên GPU,
// JS đang bận dựng màn thì chuyển động vẫn không khựng.
function toTransform({ y = 0, rotate = 0, scale = 1 } = {}) {
  return `translate3d(0px, ${y}px, 0px) rotate(${rotate}deg) scale(${scale})`;
}

const REST = toTransform();

function buildFadeVariants() {
  const transition = { duration: LIFT_TIMING.reduced };
  const show = { opacity: 1, transition };
  const hide = { opacity: 0, transition };
  return { hidden: { opacity: 0 }, enterUp: show, enterDown: show, exitUp: hide, exitDown: hide };
}

// Biến thể chuyển động cho một mảng của màn (tiêu đề, nút, thẻ demo…), khóa trùng SCREEN_MOTION.
// order: thứ tự bay (nhỏ bay trước). viewportHeight: px khung nhìn.
// Bay đi: tăng tốc, nghiêng xen kẽ trái/phải, thu nhỏ nhẹ và mờ hẳn. Trồi vào: từ phía ngược lại, giảm tốc mượt.
export function buildLiftVariants({ order, viewportHeight, reduceMotion }) {
  if (reduceMotion) return buildFadeVariants();

  const tilt = (order % 2 === 0 ? -1 : 1) * LIFT_TRAVEL.tiltDeg;
  const exitY = Math.round(viewportHeight * (LIFT_TRAVEL.exitVh + order * LIFT_TRAVEL.exitStepVh));
  const enterY = LIFT_TRAVEL.enterPx + order * LIFT_TRAVEL.enterStepPx;
  const enterDelay = LIFT_TIMING.enterDelay + order * LIFT_TIMING.stagger;
  const exitDelay = Math.min(order * LIFT_TIMING.stagger, LIFT_TIMING.exitDelayMax);

  const enterFrom = (y) => ({
    transform: [toTransform({ y, scale: LIFT_TRAVEL.enterScale }), REST],
    opacity: [0, 1],
    transition: {
      transform: { duration: LIFT_TIMING.enter, ease: LIFT_EASE.enter, delay: enterDelay },
      opacity: { duration: LIFT_TIMING.enterFade, ease: 'easeOut', delay: enterDelay },
    },
  });
  const exitTo = (y, rotate) => ({
    transform: toTransform({ y, rotate, scale: LIFT_TRAVEL.exitScale }),
    opacity: 0,
    transition: {
      transform: { duration: LIFT_TIMING.exit, ease: LIFT_EASE.exit, delay: exitDelay },
      opacity: { duration: LIFT_TIMING.exitFade, ease: 'linear', delay: exitDelay },
    },
  });

  return {
    hidden: { transform: REST, opacity: 0 },
    enterUp: enterFrom(enterY),
    enterDown: enterFrom(-enterY),
    exitUp: exitTo(-exitY, tilt),
    exitDown: exitTo(exitY, -tilt),
  };
}
