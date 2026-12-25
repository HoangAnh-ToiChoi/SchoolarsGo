import animate from 'tailwindcss-animate';
import plugin from 'tailwindcss/plugin';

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
        // Trang cũ (chưa làm lại) dùng thang ink: 950 sáng nhất → 100 đậm nhất
        ink: {
          950: '#FFFFFF', 900: tone('neutral', 4), 800: tone('neutral', 10), 700: tone('neutral', 20),
          600: tone('neutral', 32), 500: tone('neutral', 62), 400: tone('neutral', 80), 300: tone('neutral', 92),
          200: tone('neutral'), 100: tone('neutral', 100, 45),
        },
      },
      fontFamily: {
        sans: ['"Be Vietnam Pro"', 'system-ui', 'sans-serif'],
        display: ['"Playfair Display"', 'Georgia', 'serif'],
      },
      height: {
        header: '64px',
        control: '44px',   // nút chuẩn, ô nhập form UI 2.0 (vùng chạm ≥ 44px)
        chip: '32px',      // chip lọc, chip hạn nộp bo tròn
        tabbar: '68px',    // thanh 5 tab cố định đáy trên điện thoại (< 768px)
        indicator: '3px',  // vạch đỏ báo tab đang chọn ở MobileTabBar
        nav: '38px',       // mục sidebar admin, điều hướng phụ
        filter: '36px',    // nút lọc phụ
        calendar: '460px', // chiều cao khối lịch / sự kiện hạn nộp
        // Khung /chat lấp đầy màn hình: trừ header 2 tầng, padding <main>, thanh tab đáy (< md). Bản md chừa thêm 6px:
        // khoảng 768px dải tab của header dài hơn màn hình nên hiện thanh cuộn ngang
        chat: 'calc(100dvh - 15rem)',
        'chat-md': 'calc(100dvh - 11.5rem)',
      },
      width: {
        sidebar: '240px',
        menu: '340px',          // khối cột tiến trình / menu ứng tuyển
        'action-panel': '280px', // panel hành động
        drawer: '280px',
        'detail-panel': '360px', // dropdown thông báo / panel chi tiết
        'menu-lg': '360px',
        'user-menu': '248px',    // menu tài khoản người dùng
        'menu-sm': '248px',
      },
      maxWidth: {
        app: '1240px',     // chiều rộng tối đa Header + nội dung app
        content: '1200px', // chiều rộng tối đa khung nội dung trang
        search: '520px',   // ô tìm kiếm viên thuốc trên Header
        auth: '420px',     // cột form Auth
        bubble: 'min(42rem, 100%)', // bong bóng tin nhắn chat; 100% để từ quá dài phải xuống dòng, không đẩy khung rộng ra
      },
      gridTemplateColumns: {
        chat: '18rem minmax(0, 1fr)', // trang /chat: cột hội thoại + khung chat
      },
      minWidth: {
        compare: '600px',  // chiều rộng tối thiểu bảng So sánh 3 cột (cuộn ngang trong khung riêng trên mobile)
      },
      fontSize: {
        // UI 2.0
        'landing-hero': ['44px', { lineHeight: '52px', letterSpacing: '-0.025em', fontWeight: '800' }],
        'landing-lift': ['56px', { lineHeight: '62px', letterSpacing: '-0.03em', fontWeight: '800' }], // tiêu đề các màn landing nhấc bổng
        'landing-section': ['28px', { lineHeight: '36px', letterSpacing: '-0.02em', fontWeight: '700' }],
        'hero-title': ['32px', { lineHeight: '40px', letterSpacing: '-0.025em', fontWeight: '800' }],
        'auth-title': ['30px', { lineHeight: '38px', letterSpacing: '-0.02em', fontWeight: '800' }],
        'display-sm': ['30px', { lineHeight: '38px', letterSpacing: '-0.02em', fontWeight: '700' }],
        'page-title': ['28px', { lineHeight: '36px', letterSpacing: '-0.02em', fontWeight: '700' }],
        'stat': ['24px', { lineHeight: '30px', fontWeight: '800' }],
        'countdown': ['22px', { lineHeight: '1', fontWeight: '700' }],
        'card-title': ['17px', { lineHeight: '23px', letterSpacing: '-0.015em', fontWeight: '700' }],
        'block-title': ['15px', { lineHeight: '22px', fontWeight: '700' }],
        'ui-lg': ['15px', { lineHeight: '22px' }],
        'ui': ['14px', { lineHeight: '21px' }],
        'chip': ['13px', { lineHeight: '18px' }],
        'label': ['12px', { lineHeight: '16px' }],
        'label-sm': ['11px', { lineHeight: '14px' }],
        'caption-sm': ['11px', { lineHeight: '14px' }],
        'micro': ['10px', { lineHeight: '14px' }],
        // Legacy
        'display':   ['3.5rem', { lineHeight: '1.05', fontWeight: '800' }],
        'heading-1': ['2rem',   { lineHeight: '1.2',  fontWeight: '700' }],
        'heading-2': ['1.5rem', { lineHeight: '1.3',  fontWeight: '700' }],
        'heading-3': ['1.25rem',{ lineHeight: '1.4',  fontWeight: '600' }],
        'body-lg':   ['1.125rem',{ lineHeight: '1.6' }],
        'body':      ['1rem',   { lineHeight: '1.6' }],
        'body-sm':   ['0.875rem',{ lineHeight: '1.5' }],
        'caption':   ['0.75rem', { lineHeight: '1.4' }],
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
        // Legacy
        'card': '0.75rem', 'button': '0.5rem', 'input': '0.75rem', 'badge': '0.25rem', 'tag': '9999px',
      },
      spacing: {
        'page':          '2rem',
        'section':       '5rem',
        'sticky-offset': '120px', // Header 2 tầng + khoảng cách
        'sticky':        '120px',
        'filter-top':    '72px',  // Header hàng 1 (64px) + 8px
        'filter':        '72px',
        'tabbar':        '68px',  // Chiều cao MobileTabBar để ComparisonBar nâng lên tránh đè
        4.5:             '1.125rem', // 18px
        18:              '4.5rem',   // 72px
        21:              '5.25rem',  // 84px
      },
      boxShadow: {
        // UI 2.0
        tile: '0 12px 32px -16px rgba(17,17,20,.18)',
        'tile-hover': '0 18px 40px -16px rgba(17,17,20,.26)',
        menu: '0 16px 40px -12px rgba(17,17,20,.18), 0 2px 6px rgba(17,17,20,.05)',
        search: '0 1px 2px rgba(17,17,20,.06), 0 6px 16px -6px rgba(17,17,20,.10)',
        // Legacy
        'glow':    '0 0 20px color-mix(in srgb, rgb(var(--c-primary)) 25%, transparent)',
        'glow-lg': '0 0 40px color-mix(in srgb, rgb(var(--c-primary)) 35%, transparent)',
        'glow-sm': '0 0 10px color-mix(in srgb, rgb(var(--c-primary)) 15%, transparent)',
        'card':    '0 1px 3px rgba(0,0,0,0.4)',
        'card-hover': '0 8px 24px rgba(0,0,0,0.5)',
      },
      animation: {
        // Nội dung trang trồi lên khi đổi route. Không fill-mode forwards: hết hiệu ứng thì bỏ hẳn transform,
        // tránh biến vùng nội dung thành khung chứa của phần tử fixed bên trong trang.
        'page-in':        'pageIn 240ms cubic-bezier(0.22, 1, 0.36, 1)',
        'fade-in':        'fadeIn 0.25s ease-out',
        'slide-up':       'slideUp 0.3s ease-out',
        'slide-down':     'slideDown 0.3s ease-out',
        'fade-in-up':     'fadeInUp 0.5s ease-out both',
        'fade-in-up-1':   'fadeInUp 0.5s 0.1s ease-out both',
        'fade-in-up-2':   'fadeInUp 0.5s 0.2s ease-out both',
        'fade-in-up-3':   'fadeInUp 0.5s 0.3s ease-out both',
        'pulse-glow':     'pulseGlow 3s ease-in-out infinite',
        'shimmer':        'shimmer 2s linear infinite',
        'float':          'float 6s ease-in-out infinite',
      },
      keyframes: {
        pageIn: { '0%': { opacity: '0', transform: 'translateY(18px)' }, '100%': { opacity: '1', transform: 'translateY(0)' } },
        fadeIn: { '0%': { opacity: '0' }, '100%': { opacity: '1' } },
        slideUp: { '0%': { opacity: '0', transform: 'translateY(10px)' }, '100%': { opacity: '1', transform: 'translateY(0)' } },
        slideDown: { '0%': { opacity: '0', transform: 'translateY(-10px)' }, '100%': { opacity: '1', transform: 'translateY(0)' } },
        fadeInUp: { '0%': { opacity: '0', transform: 'translateY(24px)' }, '100%': { opacity: '1', transform: 'translateY(0)' } },
        pulseGlow: {
          '0%, 100%': { boxShadow: '0 0 15px color-mix(in srgb, rgb(var(--c-primary)) 15%, transparent)' },
          '50%':      { boxShadow: '0 0 35px color-mix(in srgb, rgb(var(--c-primary)) 45%, transparent)' },
        },
        shimmer: { '0%': { backgroundPosition: '-200% center' }, '100%': { backgroundPosition: '200% center' } },
        float: { '0%, 100%': { transform: 'translateY(0px)' }, '50%': { transform: 'translateY(-8px)' } },
      },
    },
  },
  plugins: [
    animate,
    // mouse: chỉ khi thiết bị có chuột hoặc bàn di, cùng điều kiện với pages/chat/hooks/useReturnFocus
    plugin(({ addVariant }) => addVariant('mouse', '@media (hover: hover) and (pointer: fine)')),
  ],
};
