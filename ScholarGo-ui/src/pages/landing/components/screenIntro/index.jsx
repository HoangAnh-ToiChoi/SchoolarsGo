import LiftFooter from '~/pages/landing/components/liftFooter';
import LiftItem from '~/pages/landing/components/liftItem';
import OrbitStage from '~/pages/landing/components/orbitStage';
import ScreenText from '~/pages/landing/components/screenText';

// Màn 0: tiêu đề giới thiệu đứng trước, cậu sinh viên với học bổng bay quanh đứng sau
// (mobile/iPad: chữ trên, ảnh dưới giống 5 màn còn lại; desktop lg+: chữ trái, ảnh phải).
export default function ScreenIntro() {
  return (
    <div className="flex h-full flex-col">
      <div className="mx-auto grid min-h-0 w-full max-w-2xl flex-1 grid-cols-1 grid-rows-[auto_minmax(0,1fr)] items-center gap-3 px-5 py-4 pr-11 md:px-10 md:py-6 md:pr-14 lg:max-w-content lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)] lg:grid-rows-1 lg:gap-8 lg:px-8 lg:pr-14 xl:px-8">
        <div className="pt-1 lg:pt-0">
          <ScreenText id="mo-dau" size="lg" />
        </div>
        <LiftItem order={4} className="h-full min-h-0">
          <OrbitStage />
        </LiftItem>
      </div>
      <LiftItem order={5} className="hidden lg:block">
        <LiftFooter />
      </LiftItem>
    </div>
  );
}
