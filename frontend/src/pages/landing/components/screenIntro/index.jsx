import LiftFooter from '~/pages/landing/components/liftFooter';
import LiftItem from '~/pages/landing/components/liftItem';
import OrbitStage from '~/pages/landing/components/orbitStage';
import ScreenText from '~/pages/landing/components/screenText';

// Màn 0: trái là lời giới thiệu, phải là cậu sinh viên với học bổng bay quanh. Điện thoại: ảnh trên, chữ dưới.
// Chân trang trong suốt nằm đáy màn. Khi cuộn, chữ bay trước, cảnh nhân vật bay sau cùng.
export default function ScreenIntro() {
  return (
    <div className="flex h-full flex-col">
      <div className="mx-auto grid min-h-0 w-full max-w-content flex-1 grid-cols-1 grid-rows-[minmax(0,1fr)_auto] items-center gap-4 px-5 pt-header md:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)] md:grid-rows-1 md:gap-8 md:px-8">
        <div className="order-2 pb-4 md:order-1 md:pb-0">
          <ScreenText id="mo-dau" size="lg" />
        </div>
        <LiftItem order={4} className="order-1 h-full min-h-[260px] md:order-2">
          <OrbitStage />
        </LiftItem>
      </div>
      <LiftItem order={5} className="hidden md:block">
        <LiftFooter />
      </LiftItem>
    </div>
  );
}
