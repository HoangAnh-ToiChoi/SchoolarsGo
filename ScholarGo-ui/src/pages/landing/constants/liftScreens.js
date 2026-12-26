import { ROUTES } from '~/utils/routes';

// 6 màn của landing, mỗi màn đúng một khung nhìn. navLabel hiện trên menu (màn mở đầu không có mục riêng),
// nextHint là dòng gợi ý màn sau ở góc dưới.
export const LIFT_SCREENS = [
  { id: 'mo-dau', name: 'Mở đầu', navLabel: null, nextHint: 'Cuộn để xem ScholarsGo làm được gì' },
  { id: 'tim-hoc-bong', name: 'Tìm & lọc', navLabel: 'Tìm học bổng', nextHint: 'Tiếp theo: học bổng nào hợp với bạn?' },
  { id: 'goi-y-ai', name: 'Gợi ý AI', navLabel: 'Gợi ý AI', nextHint: 'Tiếp theo: phân vân giữa vài học bổng?' },
  { id: 'so-sanh', name: 'So sánh', navLabel: 'So sánh', nextHint: 'Tiếp theo: sợ quên hạn nộp?' },
  { id: 'nhac-han', name: 'Nhắc hạn', navLabel: 'Nhắc hạn', nextHint: 'Tiếp theo: có gì cứ hỏi' },
  { id: 'hoi-ai', name: 'Hỏi AI', navLabel: 'Hỏi AI', nextHint: null },
];

// Nhịp chuyển màn (giây). Màn cũ mờ hẳn (exitFade) trước khi chữ màn mới rõ dần nên hai màn gối lên nhau mà không
// đè chữ. stagger: các mảng đi so le. lockMs: trong khoảng này mọi lăn/vuốt bị bỏ qua để không nhảy nhiều màn.
export const LIFT_TIMING = {
  exit: 0.42,
  exitFade: 0.2,
  exitDelayMax: 0.08,
  enter: 0.85,
  enterFade: 0.45,
  enterDelay: 0.26,
  stagger: 0.045,
  backdrop: 1.1,
  lockMs: 800,
  idleMs: 180,
  reduced: 0.2,
};

export const LIFT_EASE = {
  exit: [0.4, 0, 0.9, 0.6],
  enter: [0.22, 1, 0.36, 1],
  backdrop: [0.65, 0, 0.35, 1],
};

// Ngưỡng bắt nhịp: trackpad bắn nhiều sự kiện nhỏ nên cộng dồn deltaY tới ngưỡng mới tính một nhịp
export const WHEEL_STEP_PX = 40;
export const SWIPE_STEP_PX = 50;

// Quãng bay: mảng có order lớn đi xa hơn một chút nên các mảng tách lớp, có chiều sâu.
// exitVh, exitStepVh: phần chiều cao khung nhìn; enterPx, enterStepPx, revealPx: px; tiltDeg: độ nghiêng lúc bay đi
export const LIFT_TRAVEL = {
  exitVh: 0.5, exitStepVh: 0.04, exitScale: 0.95,
  enterPx: 64, enterStepPx: 12, enterScale: 0.97,
  revealPx: 14, tiltDeg: 3,
};

// Trạng thái của một màn, cũng là tên biến thể framer-motion các mảng bên trong nhận theo.
// Up: mọi thứ đi lên (người dùng cuộn xuống). Down: cuộn ngược.
export const SCREEN_MOTION = {
  hidden: 'hidden',
  enterUp: 'enterUp',
  enterDown: 'enterDown',
  exitUp: 'exitUp',
  exitDown: 'exitDown',
};

// Vòng nền nhạt trôi sang sau phần minh họa của màn đang xem (x: vw, y: vh, tính từ tâm khung nhìn).
// Màn mở đầu đã có vòng riêng sau nhân vật nên vòng này ẩn.
export const BACKDROP_SPOTS = [
  { x: 24, y: 0, scale: 0.8, opacity: 0 },
  { x: -24, y: 0, scale: 0.94, opacity: 1 },
  { x: 23, y: -2, scale: 1, opacity: 1 },
  { x: -20, y: 0, scale: 0.88, opacity: 1 },
  { x: 23, y: 0, scale: 1, opacity: 1 },
  { x: -23, y: -4, scale: 0.94, opacity: 1 },
];

export const LIFT_KEYS = {
  next: ['ArrowDown', 'PageDown', ' ', 'Spacebar'],
  prev: ['ArrowUp', 'PageUp'],
  first: ['Home'],
  last: ['End'],
};

// Nút hành động của từng màn: primary là nút đỏ duy nhất của màn, secondary là nút viền
export const SCREEN_ACTIONS = {
  'mo-dau': { primary: { to: ROUTES.scholarships, label: 'Tìm học bổng ngay' }, secondary: { next: true, label: 'Xem cách hoạt động' } },
  'tim-hoc-bong': { primary: { to: ROUTES.scholarships, label: 'Thử tìm ngay' }, secondary: { to: ROUTES.news, label: 'Đọc tin học bổng' } },
  'goi-y-ai': { primary: { to: ROUTES.recommend, label: 'Xem gợi ý cho tôi' }, secondary: { to: ROUTES.profile, label: 'Điền hồ sơ' } },
  'so-sanh': { primary: { to: ROUTES.compare, label: 'So sánh thử' }, secondary: { to: ROUTES.saved, label: 'Mở mục Đã lưu' } },
  'nhac-han': { primary: { to: ROUTES.deadlines, label: 'Xem lịch hạn nộp' }, secondary: { to: ROUTES.applications, label: 'Theo dõi đơn' } },
  'hoi-ai': { primary: { to: ROUTES.register, label: 'Tạo tài khoản miễn phí' }, secondary: { to: ROUTES.login, label: 'Đăng nhập' } },
};
