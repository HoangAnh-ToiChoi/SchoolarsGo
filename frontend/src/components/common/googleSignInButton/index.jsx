import { useCallback, useRef, useState } from 'react';

import GoogleLinkForm from '~/components/common/googleSignInButton/components/googleLinkForm';
import { useGoogleButton } from '~/components/common/googleSignInButton/hooks';
import { useGoogleLogin } from '~/hooks/useAuth';
import { GOOGLE_CLIENT_ID } from '~/utils/constants';

const LINK_REQUIRED = 'GOOGLE_LINK_PASSWORD_REQUIRED';

// Nút "Đăng nhập với Google" (trang đăng nhập, đăng ký). Chưa cấu hình Google thì không hiện gì.
// Email đã có tài khoản mật khẩu: hiện ô nhập mật khẩu để nối lần đầu (giữ token Google để gửi lại cùng mật khẩu)
export default function GoogleSignInButton({ text = 'continue_with' }) {
  const containerRef = useRef(null);
  const [link, setLink] = useState(null);
  const { mutate, isPending, error } = useGoogleLogin();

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
