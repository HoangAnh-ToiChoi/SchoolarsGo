import * as m from 'framer-motion/m';

import { BACKDROP_SPOTS, LIFT_EASE, LIFT_TIMING } from '~/pages/landing/constants';
import { useLift } from '~/pages/landing/hooks';

// Vòng nền nhạt trôi qua lại sau phần minh họa: thứ duy nhất không bay đi, nối các màn thành một mạch
export default function LiftBackdrop({ index }) {
  const { reduceMotion } = useLift();
  const { x, y, scale, opacity } = BACKDROP_SPOTS[index];
  const transition = { duration: reduceMotion ? 0 : LIFT_TIMING.backdrop, ease: LIFT_EASE.backdrop };

  return (
    <div aria-hidden="true" className="pointer-events-none absolute inset-0 flex items-end justify-center overflow-hidden pb-10 lg:items-center lg:pb-0">
      <m.div
        initial={false}
        animate={{ transform: `translate3d(${x}vw, ${y}vh, 0px) scale(${scale})`, opacity }}
        transition={transition}
        className="size-[72vmin] shrink-0 rounded-full bg-brand-50"
      />
    </div>
  );
}
