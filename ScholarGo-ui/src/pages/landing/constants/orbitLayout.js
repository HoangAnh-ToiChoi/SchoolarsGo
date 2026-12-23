// Hạt giống cố định: mỗi lần tải trang các thẻ ra cùng quỹ đạo, không nhảy lung tung
export const ORBIT_SEED = 20261217;

// Số thẻ bay: màn rộng 7, màn hẹp 4
export const ORBIT_CARD_COUNT = { wide: 7, narrow: 4 };

// Khoảng ngẫu nhiên của quỹ đạo. Bán kính tính theo phần bề rộng / chiều cao khung cảnh,
// màn hẹp nhỏ hơn để thẻ không tràn ngang. tilt: độ nghiêng elip (độ); period: giây cho một vòng.
export const ORBIT_SPREAD = {
  wide: { radiusX: [0.36, 0.46], radiusY: [0.26, 0.4] },
  narrow: { radiusX: [0.3, 0.4], radiusY: [0.22, 0.34] },
};
export const ORBIT_TILT = [-24, 24];
export const ORBIT_PERIOD = [18, 40];
export const ORBIT_CARD_ROTATE = [-8, 8];

// Vùng mặt nhân vật trong ảnh (tâm theo % ảnh, bán kính theo phần bề rộng ảnh): thẻ phía trước đi qua thì mờ hẳn
export const FACE_ZONE = { x: 0.42, y: 0.36, radius: 0.14 };

// Chiều sâu: phía sau nhỏ, mờ, tối; phía trước to, rõ
export const ORBIT_DEPTH = { minScale: 0.62, maxScale: 1.06, minOpacity: 0.4, maxBlur: 2.5, minBrightness: 0.82, faceOpacity: 0.12 };

// Phối cảnh khi thẻ xoay theo hướng bay (px của thuộc tính perspective, không phải className)
export const ORBIT_PERSPECTIVE = 900;
export const ORBIT_TURN_DEG = 22;
export const ORBIT_HOVER_SCALE = 1.14;
