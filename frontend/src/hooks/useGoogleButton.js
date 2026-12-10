import { useEffect, useRef } from 'react';

import { GOOGLE_CLIENT_ID, GOOGLE_GSI_SRC } from '~/utils/constants';

// Tải thư viện Google và gọi initialize ĐÚNG MỘT LẦN cho cả app (trang đăng nhập, đăng ký dùng chung).
// initialize lại mỗi lần render làm Google tải lại khung nút và gọi thêm request; kết quả đi qua `activeHandler`
// (hàm của nút đang hiện trên trang) nên không cần initialize lại khi component đổi hàm xử lý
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

/**
 * Vẽ nút "Đăng nhập với Google" vào `containerRef` một lần khi nút xuất hiện. Người dùng chọn tài khoản xong,
 * Google gọi `onCredential(idToken)`. Chưa cấu hình VITE_GOOGLE_CLIENT_ID (vd. bản demo) thì không làm gì.
 */
export function useGoogleButton(containerRef, onCredential, { text = 'continue_with' } = {}) {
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
        window.google.accounts.id.renderButton(container, { theme: 'outline', size: 'large', text, locale: 'vi', width });
      })
      // Không tải được (mạng chặn accounts.google.com): ẩn nút, người dùng vẫn đăng nhập bằng mật khẩu
      .catch(() => null);

    return () => {
      active = false;
      if (activeHandler === handle) activeHandler = null;
    };
  }, [containerRef, text]);
}
