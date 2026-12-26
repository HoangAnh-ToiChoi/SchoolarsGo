import * as m from 'framer-motion/m';

import { LIFT_TIMING, SCREEN_MOTION } from '~/pages/landing/constants';
import { ScreenActiveContext, useReadyScreens } from '~/pages/landing/hooks';

const EXIT_SECONDS = LIFT_TIMING.exit + LIFT_TIMING.exitDelayMax;
const ENTER_STATES = [SCREEN_MOTION.enterUp, SCREEN_MOTION.enterDown];

// Màn đang bay đi nằm TRÊN màn mới (người xem thấy nó bị nhấc khỏi màn mới) và chỉ ẩn hẳn khi bay xong
const ACTIVE_STYLE = { zIndex: 0, visibility: 'visible' };
const LEAVING_STYLE = { zIndex: 1, visibility: 'hidden', pointerEvents: 'none', transition: `visibility 0s ${EXIT_SECONDS}s` };

function LiftScreen({ screen, motion, isFirst }) {
  const isActive = ENTER_STATES.includes(motion);
  const Screen = screen.Component;

  return (
    <ScreenActiveContext.Provider value={isActive}>
      <m.section
        id={screen.id}
        aria-label={screen.name}
        inert={!isActive}
        initial={isFirst ? false : SCREEN_MOTION.hidden}
        animate={motion}
        style={isActive ? ACTIVE_STYLE : LEAVING_STYLE}
        className="absolute inset-0"
      >
        <Screen />
      </m.section>
    </ScreenActiveContext.Provider>
  );
}

// Khung đóng đinh cả khung nhìn. Các màn được dựng sẵn lúc máy rảnh rồi giữ nguyên trong cây (ẩn, inert):
// đổi màn chỉ còn đổi nhãn biến thể cho hai màn, các mảng bên trong tự bay theo nhãn đó.
// Mọi phần nhìn thấy của một màn phải nằm trong LiftItem: phần đứng yên sẽ nằm lại tới khi màn cũ ẩn hẳn.
export default function LiftStage({ screens, motions }) {
  const ready = useReadyScreens(screens.length);

  return (
    <div className="relative h-full w-full overflow-hidden">
      {screens.map((screen, i) => {
        const isNeeded = i < ready || motions[i] !== SCREEN_MOTION.hidden;
        return isNeeded && <LiftScreen key={screen.id} screen={screen} motion={motions[i]} isFirst={i === 0} />;
      })}
    </div>
  );
}
