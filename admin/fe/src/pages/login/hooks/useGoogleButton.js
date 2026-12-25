import { useEffect, useRef } from 'react';

import { GOOGLE_CLIENT_ID, GOOGLE_GSI_SRC } from '~/utils/constants';

// Chép từ ScholarGo-ui/src/components/common/googleSignInButton/hooks/useGoogleButton.js (sửa một bên phải sửa bên kia).
// Tải thư viện Google và initialize ĐÚNG MỘT LẦN; kết quả đi qua `activeHandler` nên không cần initialize lại
let gsiReady = null;
let activeHandler = null;

function loadGsi() {
  if (window.google?.accounts?.id) return Promise.resolve();

  return new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.src = GOOGLE_GSI_SRC;
    script.async = true;
    script.onload = resolve;
    script.onerror = () => reject(new Error('Không tải được thư viện Google'));
    document.head.appendChild(script);
  });
}

function initGsiOnce() {
  gsiReady ??= loadGsi()
    .then(() => {
      window.google.accounts.id.initialize({
        client_id: GOOGLE_CLIENT_ID,
        callback: (response) => activeHandler?.(response.credential),
      });
    })
    .catch((error) => {
      gsiReady = null; // lần sau vào trang thử tải lại
      throw error;
    });
  return gsiReady;
}

/** Vẽ nút Google vào `containerRef`. Chọn tài khoản xong, Google gọi `onCredential(idToken)`. */
export function useGoogleButton(containerRef, onCredential) {
  const handlerRef = useRef(onCredential);

  useEffect(() => {
    handlerRef.current = onCredential;
  }, [onCredential]);

  useEffect(() => {
    const container = containerRef.current;
    if (!GOOGLE_CLIENT_ID || !container) return undefined;

    let active = true;
    const handle = (credential) => handlerRef.current(credential);
    activeHandler = handle;

    initGsiOnce()
      .then(() => {
        if (!active || container.childElementCount > 0) return;
        const width = Math.min(container.offsetWidth || 320, 400);
        window.google.accounts.id.renderButton(container, { theme: 'outline', size: 'large', text: 'signin_with', locale: 'vi', width });
      })
      // Không tải được (mạng chặn accounts.google.com): ẩn nút, vẫn đăng nhập bằng mật khẩu
      .catch(() => null);

    return () => {
      active = false;
      if (activeHandler === handle) activeHandler = null;
    };
  }, [containerRef]);
}
