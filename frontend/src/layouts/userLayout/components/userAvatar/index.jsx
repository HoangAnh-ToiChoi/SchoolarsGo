import { useState } from 'react';

import { cn } from '~/utils/cn';
import { safeUrl } from '~/utils/security';

// Ảnh đại diện ở menu tài khoản: ảnh từ server (ảnh tự đặt, hoặc Gravatar theo email).
// Không có ảnh hoặc tải lỗi (email chưa đăng ký Gravatar → 404) thì hiện chữ cái đầu tên.
export default function UserAvatar({ src, initials, className = 'size-8' }) {
  const [failedSrc, setFailedSrc] = useState(null);
  const url = safeUrl(src);
  const showImage = url && failedSrc !== url;

  if (showImage) {
    return (
      <img
        src={url}
        alt=""
        aria-hidden="true"
        referrerPolicy="no-referrer"
        onError={() => setFailedSrc(url)}
        className={cn('shrink-0 rounded-full object-cover', className)}
      />
    );
  }

  return (
    <span aria-hidden="true" className={cn('flex shrink-0 items-center justify-center rounded-full bg-brand-50 text-xs font-bold text-brand-600', className)}>
      {initials}
    </span>
  );
}
