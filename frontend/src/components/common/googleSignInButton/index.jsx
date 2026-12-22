import { useCallback, useRef, useState } from 'react';

import GoogleLinkForm from '~/components/common/googleSignInButton/components/googleLinkForm';
import SlowLoading from '~/components/common/slowLoading';
import { useGoogleButton } from '~/components/common/googleSignInButton/hooks';
import { useGoogleLogin } from '~/hooks/useAuth';
import { useSlowLoading } from '~/hooks/useSlowLoading';
import { AUTH_SLOW_MS, GOOGLE_CLIENT_ID } from '~/utils/constants';

const LINK_REQUIRED = 'GOOGLE_LINK_PASSWORD_REQUIRED';

// Nút "Đăng nhập với Google" (trang đăng nhập, đăng ký). Chưa cấu hình Google thì không hiện gì.
// Email đã có tài khoản mật khẩu: hiện ô nhập mật khẩu để nối lần đầu (giữ token Google để gửi lại cùng mật khẩu)
export default function GoogleSignInButton({ text = 'continue_with' }) {
  const containerRef = useRef(null);
  const [link, setLink] = useState(null);
  const { mutate, isPending, error } = useGoogleLogin();
  const isSlow = useSlowLoading(isPending, AUTH_SLOW_MS);

  const handleCredential = useCallback((credential) => {
    setLink(null);
    mutate({ credential }, {
      onError: (err) => {
        if (err.code === LINK_REQUIRED) setLink({ credential, email: err.details?.email ?? '' });
      },
    });
  }, [mutate]);
  useGoogleButton(containerRef, handleCredential, { text });

  if (!GOOGLE_CLIENT_ID) return null;

  const linkError = link && error && error.code !== LINK_REQUIRED ? error.message : null;

  return (
    <div className="mt-6 flex flex-col gap-4">
      <div className="flex items-center gap-3 text-label text-fg-muted" aria-hidden="true">
        <span className="h-px flex-1 bg-line" />
        hoặc dùng email
        <span className="h-px flex-1 bg-line" />
      </div>
      <div ref={containerRef} aria-busy={isPending} className="flex min-h-control justify-center" />
      {isPending && (
        <div role="status" aria-live="polite" className="flex items-center justify-center gap-2 text-ui text-fg-muted">
          <span
            aria-hidden="true"
            className="size-4 shrink-0 animate-spin rounded-pill border-2 border-line-strong border-t-brand-600"
          />
          <span>Đang xác thực tài khoản Google…</span>
        </div>
      )}
      {isSlow && (
        <SlowLoading message="Máy chủ đang khởi động hoặc phản hồi chậm, vui lòng đợi thêm chút…" />
      )}
      {link && (
        <GoogleLinkForm
          email={link.email}
          errorMessage={linkError}
          isPending={isPending}
          onSubmit={(password) => mutate({ credential: link.credential, password })}
          onCancel={() => setLink(null)}
        />
      )}
    </div>
  );
}
