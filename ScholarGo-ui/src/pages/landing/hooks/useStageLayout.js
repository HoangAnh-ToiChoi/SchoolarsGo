import { useEffect, useRef, useState } from 'react';

const NARROW_QUERY = '(max-width: 1023px)';

// Đo khung cảnh và ảnh nhân vật (px) vào ref để vòng lặp quỹ đạo đọc mỗi khung hình mà không render lại.
// isNarrow là state vì đổi số thẻ (4 / 7) cần render lại, chỉ đổi khi qua mốc lg (1024px) để iPad dọc gọn.
export function useStageLayout() {
  const stageRef = useRef(null);
  const figureRef = useRef(null);
  const layoutRef = useRef({ stage: { width: 0, height: 0 }, figure: { width: 0, height: 0 } });
  const [isNarrow, setIsNarrow] = useState(() => window.matchMedia(NARROW_QUERY).matches);

  useEffect(() => {
    const media = window.matchMedia(NARROW_QUERY);
    const onChange = () => setIsNarrow(media.matches);
    media.addEventListener('change', onChange);

    const measure = () => {
      const stage = stageRef.current?.getBoundingClientRect();
      const figure = figureRef.current?.getBoundingClientRect();
      if (!stage || !figure) return;
      layoutRef.current = { stage: { width: stage.width, height: stage.height }, figure: { width: figure.width, height: figure.height } };
    };
    const observer = new ResizeObserver(measure);
    if (stageRef.current) observer.observe(stageRef.current);
    if (figureRef.current) observer.observe(figureRef.current);
    measure();

    return () => {
      media.removeEventListener('change', onChange);
      observer.disconnect();
    };
  }, []);

  return { stageRef, figureRef, layoutRef, isNarrow };
}
