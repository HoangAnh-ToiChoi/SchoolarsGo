import { useMemo } from 'react';

import studentSrc from '~/pages/landing/assets/student.webp';
import OrbitCard from '~/pages/landing/components/orbitCard';
import SceneFooter from '~/pages/landing/components/sceneFooter';
import { HERO_COPY, ORBIT_CARD_COUNT, ORBIT_SEED, SCENE_FIGURE_WIDTH, SCENE_TILT_DEG, STUDENT_IMAGE } from '~/pages/landing/constants';
import { createOrbits } from '~/pages/landing/helpers';
import { useSceneCards, useSceneParallax, useStageLayout } from '~/pages/landing/hooks';

// Cả hệ nghiêng nhẹ theo chuột: --px / --py (-1..1) do useSceneParallax ghi lên khung cảnh
const SYSTEM_TILT = `perspective(1200px) rotateX(calc(var(--py, 0) * ${-SCENE_TILT_DEG.x}deg)) rotateY(calc(var(--px, 0) * ${SCENE_TILT_DEG.y}deg))`;

// Cảnh mở đầu, đúng một màn hình: cậu sinh viên ở tâm, thẻ học bổng thật bay quỹ đạo elip quanh cậu ấy
// (nửa sau nằm sau ảnh, nửa trước nằm trước ảnh), chân cảnh nền trong suốt ở đáy.
export default function HeroSection() {
  const sceneRef = useSceneParallax();
  const { stageRef, figureRef, layoutRef, isNarrow } = useStageLayout();
  const { status, cards } = useSceneCards();
  const size = isNarrow ? 'narrow' : 'wide';
  const count = ORBIT_CARD_COUNT[size];
  const orbits = useMemo(() => createOrbits(count, { seed: ORBIT_SEED, size }), [count, size]);
  const isLoading = status === 'loading';
  // Đang tải: mọi quỹ đạo bay khung chờ. Ít học bổng hơn số quỹ đạo thì chỉ bay đủ số thẻ có
  const visibleOrbits = isLoading ? orbits : orbits.slice(0, cards.length);

  return (
    <section ref={sceneRef} aria-labelledby="landing-hero-title" className="relative flex h-scene min-h-scene flex-col overflow-hidden bg-surface">
      <h1 id="landing-hero-title" className="sr-only">{HERO_COPY.title}</h1>

      <div ref={stageRef} className="relative min-h-0 flex-1">
        <div className="absolute inset-0 flex items-center justify-center transition-transform duration-300 ease-out" style={{ transform: SYSTEM_TILT }}>
          <div ref={figureRef} className="relative z-10 w-[var(--figure-mobile)] md:w-[var(--figure)]" style={SCENE_FIGURE_WIDTH}>
            {/* Vòng tròn nền hồng nhạt, luôn nằm đúng sau nhân vật */}
            <div aria-hidden="true" className="absolute left-1/2 top-1/2 aspect-square w-4/5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-brand-50" />
            <img src={studentSrc} {...STUDENT_IMAGE} className="fadeBottom relative block h-auto w-full" />
          </div>

          <ul className="absolute left-1/2 top-1/2" aria-label="Học bổng sắp hết hạn" aria-busy={isLoading}>
            {visibleOrbits.map((orbit, index) => (
              <OrbitCard key={index} orbit={orbit} layoutRef={layoutRef} card={isLoading ? null : cards[index]} />
            ))}
          </ul>
        </div>
      </div>

      <SceneFooter />
    </section>
  );
}
