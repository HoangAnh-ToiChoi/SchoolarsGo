import DemoDeadline from '~/pages/landing/components/demoDeadline';
import ScreenText from '~/pages/landing/components/screenText';

// Màn 4: chữ bên trái, lịch hạn + nhắc email + các bước của đơn bên phải
export default function ScreenDeadline() {
  return (
    <div className="mx-auto grid h-full max-w-content grid-cols-1 content-center items-center gap-5 px-5 pb-4 pt-header md:grid-cols-2 md:pb-10 md:gap-12 md:px-8">
      <ScreenText id="nhac-han" />
      <DemoDeadline />
    </div>
  );
}
