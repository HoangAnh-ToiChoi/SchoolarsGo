import { motion, useReducedMotion } from 'framer-motion';

import { LIFT_TIMING } from '~/pages/landing/constants';

const RADIUS = 20;

// Vòng % phù hợp: nét đỏ chạy từ 0 tới score sau khi màn đã trồi lên xong (tắt chuyển động thì hiện ngay)
export default function MatchRing({ score, delay = 0 }) {
  const reduceMotion = useReducedMotion();
  const startAt = LIFT_TIMING.enterDelay + LIFT_TIMING.enter + delay;

  return (
    <svg width="52" height="52" viewBox="0 0 52 52" role="img" aria-label={`Phù hợp ${score}%`} className="shrink-0">
      <circle cx="26" cy="26" r={RADIUS} fill="none" strokeWidth="6" className="stroke-canvas" />
      <motion.circle
        cx="26"
        cy="26"
        r={RADIUS}
        fill="none"
        strokeWidth="6"
        strokeLinecap="round"
        transform="rotate(-90 26 26)"
        className="stroke-brand-600"
        initial={{ pathLength: reduceMotion ? score / 100 : 0 }}
        animate={{ pathLength: score / 100 }}
        transition={{ duration: reduceMotion ? 0 : 0.9, delay: reduceMotion ? 0 : startAt, ease: 'easeOut' }}
      />
      <text x="26" y="30" textAnchor="middle" className="fill-heading text-label font-extrabold">
        {score}%
      </text>
    </svg>
  );
}
