import { useState } from 'react';

import { cn } from '~/utils/cn';
import { safeUrl } from '~/utils/security';

// Ảnh đại diện ở header/menu tài khoản theo UI 2.0: tròn 40px nền mực #1D1D1F, chữ cái đầu màu trắng.
// Nếu có ảnh hợp lệ từ server thì hiện ảnh; tải lỗi tự lùi về chữ cái đầu.
export default function UserAvatar({ src, initials, className = 'size-10' }) {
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
        className={cn('shrink-0 rounded-pill object-cover', className)}
      />
    );
  }

  return (
    <span aria-hidden="true" className={`text-ui ${cn('flex shrink-0 items-center justify-center rounded-pill bg-heading font-bold text-white', className)}`}>
      {initials}
    </span>
  );
}
