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

// Nhịp chuyển màn (giây). Bay ra: tăng tốc dần, so le theo thứ tự mảng. Trồi vào: bắt đầu khi màn cũ đã bay
// được một đoạn, giảm tốc mượt. lockMs: trong khoảng này mọi lăn/vuốt bị bỏ qua để không nhảy nhiều màn.
export const LIFT_TIMING = {
  exit: 0.52,
  enter: 0.7,
  enterDelay: 0.38,
  stagger: 0.05,
  exitDelayMax: 0.15, // mảng cuối vẫn phải rời đi trước khi màn mới trồi vào (enterDelay), không nằm lại đè chữ mới
  lockMs: 900,
  idleMs: 180,
  reduced: 0.2,
};

export const LIFT_EASE = {
  exit: [0.55, 0, 0.8, 0.2],
  enter: [0.16, 1, 0.3, 1],
};

// Ngưỡng bắt nhịp: trackpad bắn nhiều sự kiện nhỏ nên cộng dồn deltaY tới ngưỡng mới tính một nhịp
export const WHEEL_STEP_PX = 40;
export const SWIPE_STEP_PX = 50;

// Mảng bay khỏi màn hình đi xa thêm bao nhiêu phần chiều cao khung nhìn, và nghiêng tối đa bao nhiêu độ
export const LIFT_TRAVEL = { exitVh: 1.25, enterPx: 56, tiltDeg: 3.5 };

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
