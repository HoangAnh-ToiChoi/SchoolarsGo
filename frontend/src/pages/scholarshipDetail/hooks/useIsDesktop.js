import { useSyncExternalStore } from 'react';

import { DESKTOP_MEDIA_QUERY } from '~/pages/scholarshipDetail/constants';

function subscribe(onChange) {
  const media = window.matchMedia(DESKTOP_MEDIA_QUERY);
  media.addEventListener('change', onChange);
  return () => media.removeEventListener('change', onChange);
}

function getSnapshot() {
  return window.matchMedia(DESKTOP_MEDIA_QUERY).matches;
}

/** true khi màn hình từ mốc lg: khối điều kiện nằm trong cột phụ dính; màn hẹp thì xuống sau nội dung. */
export function useIsDesktop() {
  return useSyncExternalStore(subscribe, getSnapshot);
}
