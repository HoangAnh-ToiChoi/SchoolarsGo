import { FACE_ZONE, ORBIT_DEPTH } from '../constants';

// Từ vị trí quỹ đạo (đơn vị khung cảnh) ra cách hiển thị: phía sau thì nhỏ, mờ, tối và nằm sau nhân vật;
// phía trước thì to, rõ, nằm trước. Thẻ phía trước đi ngang mặt nhân vật thì gần như trong suốt.
// stage / figure: kích thước px của khung cảnh và ảnh nhân vật (ảnh nằm giữa khung).
export function getOrbitAppearance(position, { stage, figure }) {
  const near = (position.depth + 1) / 2;
  const x = position.x * stage.width;
  const y = position.y * stage.height;
  const faceX = (FACE_ZONE.x - 0.5) * figure.width;
  const faceY = (FACE_ZONE.y - 0.5) * figure.height;
  const faceDistance = Math.hypot(x - faceX, y - faceY);
  const crossesFace = position.depth > 0 && faceDistance < FACE_ZONE.radius * figure.width * 1.6;

  const baseOpacity = ORBIT_DEPTH.minOpacity + near * (1 - ORBIT_DEPTH.minOpacity);
  return {
    x,
    y,
    front: position.depth > 0,
    scale: ORBIT_DEPTH.minScale + near * (ORBIT_DEPTH.maxScale - ORBIT_DEPTH.minScale),
    opacity: crossesFace ? ORBIT_DEPTH.faceOpacity : baseOpacity,
    blur: (1 - near) * ORBIT_DEPTH.maxBlur,
    brightness: ORBIT_DEPTH.minBrightness + near * (1 - ORBIT_DEPTH.minBrightness),
  };
}
