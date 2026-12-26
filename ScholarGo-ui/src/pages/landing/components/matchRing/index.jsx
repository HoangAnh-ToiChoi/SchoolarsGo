import { useReducedMotion } from 'framer-motion';
import * as m from 'framer-motion/m';

import { LIFT_TIMING } from '~/pages/landing/constants';
import { useScreenActive } from '~/pages/landing/hooks';

const RADIUS = 20;

// Vòng % phù hợp: nét đỏ chạy từ 0 tới score lúc màn đang trồi lên, mỗi lần quay lại màn là chạy lại (tắt chuyển động thì hiện ngay)
export default function MatchRing({ score, delay = 0 }) {
  const reduceMotion = useReducedMotion();
  const isActive = useScreenActive();
  const filled = score / 100;
  const isStill = reduceMotion || !isActive;
  // Rời màn thì giữ nguyên tới khi bay khuất rồi mới về 0
  const startAt = isActive ? LIFT_TIMING.enterDelay + LIFT_TIMING.enter / 2 + delay : LIFT_TIMING.exit + LIFT_TIMING.exitDelayMax;

  return (
    <svg width="52" height="52" viewBox="0 0 52 52" role="img" aria-label={`Phù hợp ${score}%`} className="shrink-0">
      <circle cx="26" cy="26" r={RADIUS} fill="none" strokeWidth="6" className="stroke-canvas" />
      <m.circle
        cx="26"
        cy="26"
        r={RADIUS}
        fill="none"
        strokeWidth="6"
        strokeLinecap="round"
        transform="rotate(-90 26 26)"
        className="stroke-brand-600"
        initial={{ pathLength: reduceMotion ? filled : 0 }}
        animate={{ pathLength: reduceMotion || isActive ? filled : 0 }}
        transition={{ duration: isStill ? 0 : 0.9, delay: reduceMotion ? 0 : startAt, ease: 'easeOut' }}
      />
      <text x="26" y="30" textAnchor="middle" className="fill-heading text-label font-extrabold">
        {score}%
      </text>
    </svg>
  );
}
