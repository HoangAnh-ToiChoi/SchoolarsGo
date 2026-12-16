import { useSelector } from 'react-redux';

import CtaBanner from '~/pages/landing/components/ctaBanner';
import FaqSection from '~/pages/landing/components/faqSection';
import FeatureShowcase from '~/pages/landing/components/featureShowcase';
import HeroSection from '~/pages/landing/components/heroSection';
import LandingFooter from '~/pages/landing/components/landingFooter';
import LandingNavbar from '~/pages/landing/components/landingNavbar';
import LiveScholarshipsSection from '~/pages/landing/components/liveScholarshipsSection';
import ProgramStrip from '~/pages/landing/components/programStrip';
import WorkflowSection from '~/pages/landing/components/workflowSection';
import { selectIsAuthenticated } from '~/store/slices/authSlice';

// Trang Landing Page độc lập đứng ngoài UserLayout: không sidebar trái, không thanh tìm kiếm app, không chuông/tài khoản
export default function LandingPage() {
  const isAuthenticated = useSelector(selectIsAuthenticated);

  return (
    <div className="flex min-h-screen flex-col bg-surface text-fg">
      <LandingNavbar isAuthenticated={isAuthenticated} />
      <main className="min-w-0 flex-1">
        <HeroSection isAuthenticated={isAuthenticated} />
        <ProgramStrip />
        <FeatureShowcase />
        <WorkflowSection />
        <LiveScholarshipsSection isAuthenticated={isAuthenticated} />
        <FaqSection />
        <CtaBanner isAuthenticated={isAuthenticated} />
      </main>
      <LandingFooter />
    </div>
  );
}
