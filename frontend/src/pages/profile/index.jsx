import { useLocation, useNavigate } from 'react-router-dom';
import { useSelector } from 'react-redux';
import { ArrowLeftIcon, ExclamationTriangleIcon, SignalSlashIcon, UserCircleIcon } from '@heroicons/react/24/outline';

import { Button } from '~/components/ui/button';
import { useLogout } from '~/hooks/useAuth';
import { useDocuments, useProfile } from '~/hooks/useProfile';
import { useSavedScholarships } from '~/hooks/useScholarship';
import { selectUser } from '~/store/slices/authSlice';
import { getProfileCompletion } from '~/utils/profileCompletion';
import { ROUTES } from '~/utils/routes';
import AccountCard from '~/pages/profile/components/accountCard';
import AlertSection from '~/pages/profile/components/alertSection';
import ChangePasswordForm from '~/pages/profile/components/changePasswordForm';
import DocumentSection from '~/pages/profile/components/documentSection';
import ProfileForm from '~/pages/profile/components/profileForm';
import ProfileMobileMenu from '~/pages/profile/components/profileMobileMenu';
import ProfileSidebar from '~/pages/profile/components/profileSidebar';
import ProfileSkeleton from '~/pages/profile/components/profileSkeleton';
import SessionList from '~/pages/profile/components/sessionList';
import { resolveProfileSection } from '~/pages/profile/helpers';

// Trang Hồ sơ UI 2.0 (Khuôn C):
// - Desktop (md+): 2 cột — cột trái menu 5 mục, cột phải hiển thị mục đang chọn.
// - Điện thoại (< md): không có ?section thì hiện Menu tổng (dẫn sang cả Đã lưu, Lịch hạn, Gợi ý, Tin tức);
//   có ?section thì hiện trang con kèm nút "← Hồ sơ".
export default function ProfilePage() {
  const location = useLocation();
  const navigate = useNavigate();
  const user = useSelector(selectUser);
  const logout = useLogout();
  const { data: profile, isLoading, isError, fetchStatus, refetch } = useProfile();
  const { data: documents } = useDocuments();
  const { data: saved } = useSavedScholarships();

  const { section, hasExplicitSection } = resolveProfileSection(location.search, location.hash);

  const handleSelectSection = (nextSection) => {
    navigate(`${ROUTES.profile}?section=${nextSection}`);
  };

  const handleBackToMenu = () => {
    navigate(ROUTES.profile);
  };

  if (isLoading) return <ProfileSkeleton />;

  if (!profile && !isError && fetchStatus === 'paused') {
    return (
      <section role="status" className="mx-auto flex max-w-md flex-col items-center rounded-tile border border-dashed border-line bg-surface p-10 text-center shadow-tile">
        <SignalSlashIcon className="size-8 text-fg-muted" aria-hidden="true" />
        <h2 className="mt-3 text-card-title text-heading">Đang chờ kết nối mạng</h2>
        <p className="mt-1 text-ui text-fg-muted">Thông tin hồ sơ sẽ tự tải lại khi có mạng.</p>
        <Button type="button" variant="outline" onClick={() => refetch()} className="mt-4">
          Thử lại
        </Button>
      </section>
    );
  }

  if (isError) {
    return (
      <section role="alert" className="mx-auto flex max-w-md flex-col items-center rounded-tile border border-line bg-surface p-10 text-center shadow-tile">
        <ExclamationTriangleIcon className="size-8 text-danger-600" aria-hidden="true" />
        <h2 className="mt-3 text-card-title text-heading">Không tải được thông tin hồ sơ</h2>
        <p className="mt-1 text-ui text-fg-muted">Đã xảy ra lỗi khi kết nối máy chủ. Vui lòng thử lại.</p>
        <Button type="button" variant="outline" onClick={() => refetch()} className="mt-4">
          Thử lại
        </Button>
      </section>
    );
  }

  if (!profile) {
    return (
      <section className="mx-auto flex max-w-md flex-col items-center rounded-tile border border-dashed border-line bg-surface p-10 text-center shadow-tile">
        <UserCircleIcon className="size-8 text-fg-muted" aria-hidden="true" />
        <h2 className="mt-3 text-card-title text-heading">Chưa có thông tin hồ sơ</h2>
        <p className="mt-1 text-ui text-fg-muted">Đăng nhập để xem và quản lý hồ sơ học tập của bạn.</p>
      </section>
    );
  }

  const { percent } = getProfileCompletion(profile);
  const sectionContent = (
    <div key={section} className="min-w-0 space-y-5 motion-safe:animate-page-in">
      {section === 'academic' && <ProfileForm profile={profile} />}
      {section === 'documents' && <DocumentSection />}
      {section === 'alerts' && <AlertSection profile={profile} />}
      {section === 'account' && (
        <>
          <AccountCard />
          <SessionList />
          <ChangePasswordForm />
        </>
      )}
    </div>
  );

  return (
    <section className="min-w-0 motion-safe:animate-page-in">
      {/* Điện thoại (< md): chưa chọn ?section thì hiện Menu tổng */}
      {!hasExplicitSection && (
        <div className="md:hidden">
          <ProfileMobileMenu
            user={user}
            completionPercent={percent}
            documentCount={(documents ?? []).length}
            savedCount={(saved ?? []).length}
            onSelectSection={handleSelectSection}
            onLogout={() => logout.mutate()}
          />
        </div>
      )}

      {/* Chỉ mount sectionContent 1 lần trong DOM để tránh trùng #id, dialog và switch */}
      <div
        className={
          hasExplicitSection
            ? 'grid items-start gap-6 md:grid-cols-[260px_minmax(0,1fr)]'
            : 'hidden items-start gap-6 md:grid md:grid-cols-[260px_minmax(0,1fr)]'
        }
      >
        <div className="hidden md:block">
          <ProfileSidebar
            user={user}
            completionPercent={percent}
            activeSection={section}
            onSelectSection={handleSelectSection}
            onLogout={() => logout.mutate()}
          />
        </div>

        <div className="flex min-w-0 flex-col gap-4">
          {hasExplicitSection && (
            <button
              type="button"
              onClick={handleBackToMenu}
              className="inline-flex w-fit items-center gap-1.5 rounded-control text-ui font-semibold text-fg-muted transition-colors hover:text-heading focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40 md:hidden"
            >
              <ArrowLeftIcon className="size-4" aria-hidden="true" />
              Hồ sơ
            </button>
          )}
          {sectionContent}
        </div>
      </div>
    </section>
  );
}
