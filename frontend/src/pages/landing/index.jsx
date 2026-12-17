import { useSelector } from 'react-redux';

import HeroSection from '~/pages/landing/components/heroSection';
import LandingNavbar from '~/pages/landing/components/landingNavbar';
import { selectIsAuthenticated } from '~/store/slices/authSlice';

// Landing chỉ còn đúng một màn hình: thanh trên, cảnh nhân vật + thẻ bay quỹ đạo, chân cảnh trong suốt.
// Các khối cũ (featureShowcase, workflowSection, liveScholarshipsSection, faqSection, ctaBanner,
// productShowcase, landingFooter, programStrip) vẫn giữ file trong components/ để đợt làm chương cuộn dùng lại.
export default function LandingPage() {
  const isAuthenticated = useSelector(selectIsAuthenticated);

  return (
    <div className="flex min-h-svh flex-col bg-surface text-fg">
      <LandingNavbar isAuthenticated={isAuthenticated} />
      <main className="min-w-0 flex-1">
        <HeroSection />
      </main>
    </div>
  );
}
