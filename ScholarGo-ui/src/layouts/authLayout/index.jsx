import { Link, useLocation } from 'react-router-dom';

import studentSideImg from '~/assets/studentSide.webp';
import BrandWordmark from '~/components/common/brandWordmark';
import BackLink from '~/components/common/backLink';
import { ROUTES } from '~/utils/routes';

const STUDENT_ARTWORK_ALT = 'Cậu sinh viên đeo tai nghe, áo khoác đỏ đang nhìn vào laptop tìm học bổng';
// Ảnh gốc bị cắt sát mép trái (laptop), mép dưới (mặt bàn) và mép phải (vai áo):
// làm mờ dần viền bằng mặt nạ elip để nhân vật tan tự nhiên vào nền tối, không lộ cạnh cắt vuông.
const ARTWORK_MASK = '[mask-image:radial-gradient(ellipse_60%_62%_at_53%_45%,black_46%,transparent_96%)]';

// Khuôn D (Auth UI 2.0): 2 cột trên desktop (cột trái nền tối #111114 + câu nhấn Playfair + nhân vật 3D,
// cột phải form trắng max-w 420px). Điện thoại ẩn cột trái, chỉ giữ logo + câu nhấn + form.
export default function AuthLayout({
  title,
  description,
  headlineStart = 'Học bổng tiếp theo',
  headlineAccent = 'có tên bạn.',
  backTo = null,
  backLabel = 'Đăng nhập',
  illustration,
  children,
}) {
  const { pathname } = useLocation();
  const artwork = illustration === undefined ? (
    <img
      src={studentSideImg}
      alt={STUDENT_ARTWORK_ALT}
      loading="eager"
      decoding="async"
      className={`mx-auto block h-auto w-full max-w-md object-contain ${ARTWORK_MASK}`}
    />
  ) : illustration;

  return (
    <div className="grid min-h-screen bg-surface text-fg lg:grid-cols-2">
      <aside className="relative hidden flex-col justify-between overflow-hidden bg-canvas-dark p-10 text-white lg:flex xl:p-12">
        <Link
          to={ROUTES.home}
          aria-label="ScholarsGo — Trang chủ"
          className="w-fit rounded-control py-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-dark"
        >
          <BrandWordmark dark className="text-2xl" />
        </Link>

        <div className="my-auto max-w-lg py-6">
          <p className="text-landing-hero font-extrabold tracking-tight text-white">
            {headlineStart}{' '}
            <em className="font-display font-semibold italic text-brand-dark">{headlineAccent}</em>
          </p>
          <p className="mt-4 text-ui-lg text-white/70">
            Tìm kiếm học bổng thật, đối chiếu điều kiện hồ sơ và theo dõi từng hạn nộp trên cùng một không gian gọn gàng.
          </p>
          {artwork && (
            <div className="relative mt-6 flex items-center justify-center">
              <span aria-hidden="true" className="pointer-events-none absolute size-72 rounded-full bg-brand-600/20 blur-3xl" />
              <div className="relative z-10 w-full">{artwork}</div>
            </div>
          )}
        </div>

        <p className="text-label font-medium text-white/60">ScholarsGo · đồ án của nhóm TAN</p>
      </aside>

      <main className="flex min-w-0 flex-col justify-center px-5 py-10 sm:px-8 lg:px-12">
        <div key={pathname} className="mx-auto w-full max-w-auth motion-safe:animate-page-in">
          <div className="mb-8 lg:hidden">
            <Link
              to={ROUTES.home}
              aria-label="ScholarsGo — Trang chủ"
              className="inline-flex rounded-control py-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40"
            >
              <BrandWordmark className="text-2xl" />
            </Link>
            <p className="mt-2 text-ui text-fg-muted">
              {headlineStart}{' '}
              <em className="font-display font-semibold italic text-brand-600">{headlineAccent}</em>
            </p>
          </div>

          {backTo && (
            <div className="mb-6">
              <BackLink to={backTo}>{backLabel}</BackLink>
            </div>
          )}

          {title && (
            <header className="mb-7">
              <h1 className="text-auth-title text-heading">{title}</h1>
              {description && <p className="mt-2 text-ui-lg text-fg-muted">{description}</p>}
            </header>
          )}

          {children}
        </div>
      </main>
    </div>
  );
}
