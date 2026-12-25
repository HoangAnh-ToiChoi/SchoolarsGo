import { useEffect } from 'react';
import { useSelector } from 'react-redux';

import LiftCounter from '~/pages/landing/components/liftCounter';
import LiftDots from '~/pages/landing/components/liftDots';
import LiftNavbar from '~/pages/landing/components/liftNavbar';
import LiftStage from '~/pages/landing/components/liftStage';
import ScreenAsk from '~/pages/landing/components/screenAsk';
import ScreenCompare from '~/pages/landing/components/screenCompare';
import ScreenDeadline from '~/pages/landing/components/screenDeadline';
import ScreenIntro from '~/pages/landing/components/screenIntro';
import ScreenRecommend from '~/pages/landing/components/screenRecommend';
import ScreenSearch from '~/pages/landing/components/screenSearch';
import { LIFT_SCREENS } from '~/pages/landing/constants';
import { LiftContext, useLiftValue, useStepNavigation } from '~/pages/landing/hooks';
import { selectIsAuthenticated } from '~/store/slices/authSlice';

const SCREEN_COMPONENTS = [ScreenIntro, ScreenSearch, ScreenRecommend, ScreenCompare, ScreenDeadline, ScreenAsk];
const SCREENS = LIFT_SCREENS.map((screen, index) => ({ ...screen, Component: SCREEN_COMPONENTS[index] }));

// Landing cho khách: 6 màn, mỗi màn đúng một khung nhìn. Mỗi nhịp lăn / vuốt / phím, mọi thứ trên màn
// bị nhấc bổng bay khỏi màn hình và màn sau trồi lên. Trang không cuộn thật nên khóa cuộn của body.
export default function LandingPage() {
  const isAuthenticated = useSelector(selectIsAuthenticated);
  const { index, direction, goTo, next } = useStepNavigation(SCREENS.length);
  const lift = useLiftValue({ direction, goTo, next });

  useEffect(() => {
    const { overflow } = document.body.style;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = overflow;
    };
  }, []);

  return (
    <LiftContext.Provider value={lift}>
      <div className="fixed inset-0 flex h-dvh flex-col touch-none overflow-hidden bg-surface text-fg">
        <LiftNavbar index={index} onSelect={goTo} isAuthenticated={isAuthenticated} />
        <main className="relative min-h-0 flex-1 overflow-hidden">
          <LiftStage screens={SCREENS} index={index} />
        </main>
        <LiftDots index={index} onSelect={goTo} />
        <LiftCounter index={index} onNext={next} />
        <p className="sr-only" aria-live="polite">
          Màn {index + 1} trên {SCREENS.length}: {SCREENS[index].name}
        </p>
      </div>
    </LiftContext.Provider>
  );
}
