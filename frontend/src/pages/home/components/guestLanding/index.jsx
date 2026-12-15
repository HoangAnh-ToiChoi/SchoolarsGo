import CompareSection from '~/pages/home/components/guestLanding/compareSection';
import HeroSection from '~/pages/home/components/guestLanding/heroSection';
import StepsSection from '~/pages/home/components/guestLanding/stepsSection';

// Khối Landing Page giới thiệu ScholarsGo cho khách chưa đăng nhập (tải lười qua React.lazy)
export default function GuestLanding() {
  return (
    <section aria-label="Giới thiệu ScholarsGo" className="min-w-0 space-y-8">
      <HeroSection />
      <CompareSection />
      <StepsSection />
    </section>
  );
}
