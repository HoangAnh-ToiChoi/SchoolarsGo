import { useState } from 'react';
import { NewspaperIcon } from '@heroicons/react/24/outline';

import { NEWS_FALLBACK_IMAGE } from '~/pages/news/constants';

// Ảnh bìa tin: thử ảnh gốc tối đa 1 lần, lỗi thì thử ảnh dự phòng đúng 1 lần;
// nếu vẫn lỗi (hoặc nguồn ngoài bị chặn) chuyển sang khung nền tĩnh để không lặp onError gây giật chữ alt.
export default function NewsImage({ src, alt }) {
  const [state, setState] = useState({ src, stage: 'primary' });
  const stage = state.src === src ? state.stage : 'primary';

  const activeSrc = stage === 'primary' ? src : NEWS_FALLBACK_IMAGE;

  if (!activeSrc || stage === 'placeholder') {
    return (
      <div
        aria-hidden="true"
        className="flex size-full flex-col items-center justify-center gap-2 bg-canvas text-fg-muted"
      >
        <NewspaperIcon className="size-8" />
        <span className="text-label font-medium">Tin tức</span>
      </div>
    );
  }

  const handleError = () => {
    const nextStage = stage === 'primary' && src !== NEWS_FALLBACK_IMAGE ? 'fallback' : 'placeholder';
    setState({ src, stage: nextStage });
  };

  return (
    <img
      src={activeSrc}
      alt={alt}
      loading="lazy"
      decoding="async"
      className="size-full object-cover transition-transform duration-300 group-hover:scale-105 motion-reduce:transform-none"
      onError={handleError}
    />
  );
}
