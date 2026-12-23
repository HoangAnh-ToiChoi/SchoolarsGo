import animate from 'tailwindcss-animate';

// Pha một màu gốc: pct% màu gốc + phần còn lại là trắng; dark > 0 thì pha thêm đen.
// Trả về hàm để Tailwind vẫn dùng được độ mờ (VD bg-primary/10).
const tone = (name, pct = 100, dark = 0) => {
  let color = `rgb(var(--c-${name}))`;
  if (dark) color = `color-mix(in srgb, ${color} ${100 - dark}%, black)`;
  if (pct < 100) color = `color-mix(in srgb, ${color} ${pct}%, white)`;
  return ({ opacityValue }) =>
    opacityValue === undefined || opacityValue === '1'
      ? color
      : `color-mix(in srgb, ${color} calc(${opacityValue} * 100%), transparent)`;
};

// Thang 50–900 từ một màu gốc (600 = đúng màu gốc)
const scale = (name) => ({
  50: tone(name, 7), 100: tone(name, 13), 200: tone(name, 26), 300: tone(name, 45), 400: tone(name, 75),
  500: tone(name, 90), 600: tone(name), 700: tone(name, 100, 18), 800: tone(name, 100, 34), 900: tone(name, 100, 50),
});

// Bộ màu cho nhãn: chữ, nền, viền
const badge = (name) => ({ fg: tone(name, 100, name === 'primary' ? 10 : 0), bg: tone(name, 7), line: tone(name, 26) });

/** @type {import('tailwindcss').Config} */
export default {
  // Theme rút gọn từ ScholarGo-ui/tailwind.config.js: hai trang cùng một bộ màu và cỡ chữ
  content: [
    './index.html',
    './src/**/*.{js,jsx}',
  ],
  theme: {
    extend: {
      // Mọi màu sinh ra từ 5 màu gốc trong src/index.css (--c-primary, --c-neutral,
      // --c-success, --c-warning, --c-danger). File này chỉ pha sáng/tối, không chứa mã màu.
      colors: {
        white: '#FFFFFF',
        transparent: 'transparent',
        current: 'currentColor',
        // Màu gốc
        // 300/400 dùng làm màu nhấn ở trang cũ nên đậm hơn thang chuẩn
        primary: { ...scale('primary'), 300: tone('primary', 85), 400: tone('primary'), DEFAULT: tone('primary'), foreground: '#FFFFFF' },
        neutral: scale('neutral'),
        success: scale('success'),
        warning: scale('warning'),
        danger: scale('danger'),
        // Tên dùng trong component UI 2.0 (nền trắng/xám sương, chữ mực #1D1D1F, đỏ #CC2C2C chỉ để bấm)
        brand: { ...scale('primary'), 50: '#FFF1F2', 700: '#A82222', dark: '#FF6B6B', 'dark-soft': '#FF8A8A' },
        heading: tone('neutral'),
        canvas: { DEFAULT: '#F5F5F7', dark: '#111114' },
        surface: '#FFFFFF',
        hover: tone('neutral', 5),
        track: tone('neutral', 8),
        line: { DEFAULT: '#E5E7EB', soft: '#F3F4F6', strong: '#D1D5DB' },
        fg: { DEFAULT: tone('neutral'), secondary: '#3F3F46', soft: '#3F3F46', muted: '#6E6E73' },
        urgent: badge('danger'),
        soon: badge('warning'),
        open: { fg: tone('success'), bg: '#E7F5EE', line: tone('success', 26) },
        abroad: { fg: '#FFFFFF', bg: tone('neutral'), line: tone('neutral') },
        domestic: { fg: tone('neutral'), bg: '#FFFFFF', line: tone('neutral') },
        // Token của shadcn/ui
        background: '#FFFFFF',
        foreground: tone('neutral'),
        border: '#E5E7EB',
        input: '#E5E7EB',
        ring: tone('primary'),
        card: { DEFAULT: '#FFFFFF', foreground: tone('neutral') },
        popover: { DEFAULT: '#FFFFFF', foreground: tone('neutral') },
        secondary: { DEFAULT: tone('neutral'), foreground: '#FFFFFF' },
        muted: { DEFAULT: '#F5F5F7', foreground: '#6E6E73' },
        accent: { DEFAULT: tone('neutral', 5), foreground: tone('neutral') },
        destructive: { DEFAULT: tone('danger'), foreground: '#FFFFFF' },
      },
      fontFamily: {
        sans: ['"Be Vietnam Pro"', 'system-ui', 'sans-serif'],
      },
      height: {
        header: '64px',
        control: '44px',   // nút chuẩn, ô nhập form UI 2.0 (vùng chạm ≥ 44px)
        chip: '32px',      // chip lọc, chip hạn nộp bo tròn
        nav: '38px',       // mục sidebar
        chart: '240px',    // khung biểu đồ
      },
      width: {
        sidebar: '240px',
        drawer: '280px',
      },
      maxWidth: {
        app: '1240px',     // chiều rộng tối đa Header + nội dung app
        auth: '420px',     // cột form Auth
      },
      minWidth: {
        table: '720px',   // bảng quản trị cuộn ngang trong khung riêng trên màn nhỏ
      },
      fontSize: {
        // UI 2.0
        'auth-title': ['30px', { lineHeight: '38px', letterSpacing: '-0.02em', fontWeight: '800' }],
        'display-sm': ['30px', { lineHeight: '38px', letterSpacing: '-0.02em', fontWeight: '700' }],
        'page-title': ['28px', { lineHeight: '36px', letterSpacing: '-0.02em', fontWeight: '700' }],
        'stat': ['24px', { lineHeight: '30px', fontWeight: '800' }],
        'card-title': ['17px', { lineHeight: '23px', letterSpacing: '-0.015em', fontWeight: '700' }],
        'block-title': ['15px', { lineHeight: '22px', fontWeight: '700' }],
        'ui-lg': ['15px', { lineHeight: '22px' }],
        'ui': ['14px', { lineHeight: '21px' }],
        'chip': ['13px', { lineHeight: '18px' }],
        'label': ['12px', { lineHeight: '16px' }],
        'label-sm': ['11px', { lineHeight: '14px' }],
        'caption-sm': ['11px', { lineHeight: '14px' }],
        'micro': ['10px', { lineHeight: '14px' }],
      },
      borderRadius: {
        // UI 2.0
        lg: 'var(--radius)',
        md: 'calc(var(--radius) - 2px)',
        sm: 'calc(var(--radius) - 4px)',
        pill: '9999px',   // nút, chip lọc, chip hạn nộp, ô tìm kiếm
        tile: '20px',     // thẻ học bổng, thẻ nội dung
        panel: '24px',    // khối lớn
        modal: '32px',    // modal / dải CTA lớn
        inner: '12px',    // ô con trong thẻ, ô nhập form
        control: '12px',  // ô nhập, mục menu
      },
      boxShadow: {
        // UI 2.0
        tile: '0 12px 32px -16px rgba(17,17,20,.18)',
        'tile-hover': '0 18px 40px -16px rgba(17,17,20,.26)',
        menu: '0 16px 40px -12px rgba(17,17,20,.18), 0 2px 6px rgba(17,17,20,.05)',
        search: '0 1px 2px rgba(17,17,20,.06), 0 6px 16px -6px rgba(17,17,20,.10)',
      },
      animation: {
        // Nội dung trang trồi lên khi đổi route. Không fill-mode forwards: hết hiệu ứng thì bỏ hẳn transform,
        // tránh biến vùng nội dung thành khung chứa của phần tử fixed bên trong trang.
        'page-in':        'pageIn 240ms cubic-bezier(0.22, 1, 0.36, 1)',
      },
      keyframes: {
        pageIn: { '0%': { opacity: '0', transform: 'translateY(18px)' }, '100%': { opacity: '1', transform: 'translateY(0)' } },
      },
    },
  },
  plugins: [animate],
};
