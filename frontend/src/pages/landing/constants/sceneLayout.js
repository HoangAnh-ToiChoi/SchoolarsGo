// Bề rộng nhân vật (không px cứng): cao khoảng 74% màn hình trên máy tính (ảnh 870×745 nên rộng ≈ 86svh),
// không quá 92% bề ngang. Màn hẹp: 86% bề ngang.
export const SCENE_FIGURE_WIDTH = { '--figure': 'min(86svh, 92vw)', '--figure-mobile': 'min(86vw, 52svh)' };

// Cả hệ thẻ + nhân vật nghiêng nhẹ theo chuột (độ cho mỗi nửa màn hình rê chuột)
export const SCENE_TILT_DEG = { x: 4, y: 6 };
