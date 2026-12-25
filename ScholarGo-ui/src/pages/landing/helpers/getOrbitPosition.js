// Vị trí thẻ trên quỹ đạo tại thời điểm t (giây), đơn vị là phần của khung cảnh (nhân vật ở tâm 0,0).
// depth: -1 xa nhất (sau nhân vật) → 1 gần nhất (trước nhân vật). heading: hướng bay ngang (-1..1) để xoay thẻ.
export function getOrbitPosition(orbit, t) {
  const angle = orbit.phase + (orbit.direction * Math.PI * 2 * t) / orbit.period;
  const flatX = Math.cos(angle) * orbit.radiusX;
  const flatY = Math.sin(angle) * orbit.radiusY;
  const cosTilt = Math.cos(orbit.tiltRad);
  const sinTilt = Math.sin(orbit.tiltRad);

  return {
    x: flatX * cosTilt - flatY * sinTilt,
    y: flatX * sinTilt + flatY * cosTilt,
    depth: Math.sin(angle),
    heading: -Math.sin(angle) * orbit.direction,
  };
}
