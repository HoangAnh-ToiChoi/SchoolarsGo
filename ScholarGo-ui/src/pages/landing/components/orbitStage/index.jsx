import { useMemo } from 'react';

import studentSrc from '~/assets/studentSide.webp';
import OrbitCard from '~/pages/landing/components/orbitCard';
import { ORBIT_CARD_COUNT, ORBIT_SEED, STUDENT_IMAGE } from '~/pages/landing/constants';
import { createOrbits } from '~/pages/landing/helpers';
import { useSceneCards, useStageLayout } from '~/pages/landing/hooks';

// Ảnh bị cắt sát mép trái (laptop) và mép dưới (mặt bàn): làm mờ dần hai mép đó cho khỏi lộ đường cắt
const FIGURE_MASK = '[mask-image:radial-gradient(ellipse_72%_68%_at_58%_44%,black_62%,transparent_100%)]';

// Cậu sinh viên nhìn laptop, thẻ học bổng thật bay quỹ đạo elip quanh cậu ấy: nửa vòng sau nằm sau ảnh
// (nhỏ, mờ), nửa vòng trước nằm trước ảnh. Đang tải thì bay khung chờ; API lỗi / rỗng thì thẻ mẫu.
export default function OrbitStage() {
  const { stageRef, figureRef, layoutRef, isNarrow } = useStageLayout();
  const { status, cards } = useSceneCards();
  const size = isNarrow ? 'narrow' : 'wide';
  const count = ORBIT_CARD_COUNT[size];
  const orbits = useMemo(() => createOrbits(count, { seed: ORBIT_SEED, size }), [count, size]);
  const isLoading = status === 'loading';
  const visibleOrbits = isLoading ? orbits : orbits.slice(0, cards.length);

  return (
    <div ref={stageRef} className="relative h-full w-full overflow-hidden">
      <div className="absolute inset-0 flex items-center justify-center p-2">
        <div
          ref={figureRef}
          className="relative z-10 flex max-h-full w-[min(70vw,280px)] items-center justify-center md:w-[min(44vw,360px)] lg:w-[min(38vw,500px)]"
        >
          <div aria-hidden="true" className="absolute left-[56%] top-1/2 aspect-square max-h-full w-[82%] -translate-x-1/2 -translate-y-1/2 rounded-full bg-brand-50" />
          <img
            src={studentSrc}
            {...STUDENT_IMAGE}
            className={`relative block max-h-[38dvh] w-auto max-w-full object-contain md:max-h-[44dvh] lg:max-h-[68dvh] ${FIGURE_MASK}`}
          />
        </div>

        <ul className="absolute left-1/2 top-1/2" aria-label="Học bổng sắp hết hạn" aria-busy={isLoading}>
          {visibleOrbits.map((orbit, index) => (
            <OrbitCard key={index} orbit={orbit} layoutRef={layoutRef} card={isLoading ? null : cards[index]} />
          ))}
        </ul>
      </div>
    </div>
  );
}
