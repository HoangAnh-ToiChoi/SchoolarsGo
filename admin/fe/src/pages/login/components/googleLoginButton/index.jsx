import { useCallback, useRef } from 'react';

import { useGoogleLogin } from '~/hooks/useSession';
import { useGoogleButton } from '~/pages/login/hooks/useGoogleButton';
import { GOOGLE_CLIENT_ID } from '~/utils/constants';

// Chỉ tài khoản đã đăng nhập Google ở web sinh viên và có quyền admin mới vào được. Chưa cấu hình thì không hiện
export default function GoogleLoginButton() {
  const containerRef = useRef(null);
  const { mutate, isPending, error } = useGoogleLogin();
  const handleCredential = useCallback((credential) => mutate(credential), [mutate]);
  useGoogleButton(containerRef, handleCredential);

  if (!GOOGLE_CLIENT_ID) return null;

  return (
    <div className="mt-6 flex flex-col gap-3">
      <div className="flex items-center gap-3 text-label text-fg-muted" aria-hidden="true">
        <span className="h-px flex-1 bg-line" />
        hoặc
        <span className="h-px flex-1 bg-line" />
      </div>
      {error && (
        <p role="alert" className="rounded-inner border border-urgent-line bg-urgent-bg px-4 py-3 text-ui text-urgent-fg">{error.message}</p>
      )}
      <div ref={containerRef} aria-busy={isPending} className="flex min-h-control justify-center" />
      {isPending && <p role="status" aria-live="polite" className="text-center text-ui text-fg-muted">Đang xác thực tài khoản Google…</p>}
    </div>
  );
}
