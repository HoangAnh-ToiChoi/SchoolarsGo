import DemoDeadline from '~/pages/landing/components/demoDeadline';
import ScreenText from '~/pages/landing/components/screenText';

// Màn 4: chữ bên trái, lịch hạn + nhắc email + các bước của đơn bên phải
export default function ScreenDeadline() {
  return (
    <div className="mx-auto grid h-full max-w-2xl grid-cols-1 content-center items-center gap-4 px-5 py-4 pr-11 md:gap-5 md:px-10 md:pr-14 lg:max-w-content lg:grid-cols-2 lg:gap-10 lg:px-8 lg:pr-14 lg:pb-16 xl:gap-12 xl:px-8">
      <ScreenText id="nhac-han" />
      <DemoDeadline />
    </div>
  );
}
