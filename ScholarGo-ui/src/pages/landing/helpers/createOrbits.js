import { ORBIT_CARD_ROTATE, ORBIT_PERIOD, ORBIT_SPREAD, ORBIT_TILT } from '../constants';

// Bộ sinh số giả ngẫu nhiên mulberry32: cùng hạt giống → cùng dãy số
function createRandom(seed) {
  let state = seed >>> 0;
  return function next() {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function between(random, [min, max]) {
  return min + random() * (max - min);
}

// Tạo quỹ đạo elip cho từng thẻ: bán kính, độ nghiêng, chu kỳ, chiều quay, pha, góc xoay thẻ đều khác nhau.
// Pha chia đều quanh vòng (cộng chút lệch) để lúc mở trang thẻ không dồn một chỗ.
export function createOrbits(count, { seed, size = 'wide' }) {
  const random = createRandom(seed);
  const spread = ORBIT_SPREAD[size];

  return Array.from({ length: count }, (_, index) => {
    const evenPhase = (index / count) * Math.PI * 2;
    return {
      radiusX: between(random, spread.radiusX),
      radiusY: between(random, spread.radiusY),
      tiltRad: (between(random, ORBIT_TILT) * Math.PI) / 180,
      period: between(random, ORBIT_PERIOD),
      direction: random() < 0.5 ? -1 : 1,
      phase: evenPhase + between(random, [-0.3, 0.3]),
      cardRotate: between(random, ORBIT_CARD_ROTATE),
    };
  });
}
