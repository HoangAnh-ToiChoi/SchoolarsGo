import LiftFooter from '~/pages/landing/components/liftFooter';
import LiftItem from '~/pages/landing/components/liftItem';
import OrbitStage from '~/pages/landing/components/orbitStage';
import ScreenText from '~/pages/landing/components/screenText';

// Màn 0: trái là lời giới thiệu, phải là cậu sinh viên với học bổng bay quanh. Điện thoại: ảnh trên, chữ dưới.
// Chân trang trong suốt nằm đáy màn. Khi cuộn, chữ bay trước, cảnh nhân vật bay sau cùng.
export default function ScreenIntro() {
  return (
    <div className="flex h-full flex-col">
      <div className="mx-auto grid min-h-0 w-full max-w-2xl flex-1 grid-cols-1 grid-rows-[minmax(0,1fr)_auto] items-center gap-3 px-5 py-3 pr-11 md:px-10 md:py-5 md:pr-14 lg:max-w-content lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)] lg:grid-rows-1 lg:gap-8 lg:px-8 lg:pr-14 xl:px-8">
        <div className="order-2 pb-2 lg:order-1 lg:pb-0">
          <ScreenText id="mo-dau" size="lg" />
        </div>
        <LiftItem order={4} className="order-1 h-full min-h-0 lg:order-2">
          <OrbitStage />
        </LiftItem>
      </div>
      <LiftItem order={5} className="hidden lg:block">
        <LiftFooter />
      </LiftItem>
    </div>
  );
}
