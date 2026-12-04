import { useSearchParams } from 'react-router-dom';
import { motion } from 'framer-motion';

import BackLink from '~/components/common/backLink';
import VerifyResult from '~/pages/verifyEmail/components/verifyResult';
import { getVerifyView } from '~/pages/verifyEmail/helpers';
import { useVerifyEmail } from '~/pages/verifyEmail/hooks';
import { ROUTES } from '~/utils/routes';

// Trang mở từ link trong mail xác minh (/verifyEmail?token=…). Chỉ ghép component, gọi API qua hook
export default function VerifyEmailPage() {
  const [searchParams] = useSearchParams();
  const token = searchParams.get('token');
  const { isSuccess, error, refetch } = useVerifyEmail(token);
  const view = getVerifyView({ token, isSuccess, error });

  return (
    <motion.div className="min-h-screen bg-ink-950 flex items-center justify-center px-4 py-16" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.2 }}>
      <div className="w-full max-w-md">
        <BackLink to={ROUTES.login} className="mb-8">Đăng nhập</BackLink>
        <div className="bg-ink-900 border border-ink-800 rounded-card p-8">
          {view === 'loading' ? (
            <div role="status" className="flex flex-col items-center gap-3 py-6 text-sm text-ink-400">
              <div className="h-8 w-8 animate-spin rounded-full border-2 border-ink-700 border-t-primary-400" aria-hidden="true" />
              Đang xác minh email…
            </div>
          ) : (
            <VerifyResult view={view} message={error?.message} onRetry={() => refetch()} />
          )}
        </div>
      </div>
    </motion.div>
  );
}
