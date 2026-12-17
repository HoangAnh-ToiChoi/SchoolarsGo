import { useEffect, useRef } from 'react';

// Rê chuột trên cảnh mở đầu → ghi vị trí chuột (-1..1) vào biến CSS --px, --py của khung cảnh.
// Thẻ và nhân vật đọc biến này để trôi nhẹ. Bỏ qua trên màn cảm ứng và khi người dùng tắt chuyển động.
export function useSceneParallax() {
  const sceneRef = useRef(null);

  useEffect(() => {
    const scene = sceneRef.current;
    const finePointer = window.matchMedia('(pointer: fine)').matches;
    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (!scene || !finePointer || reduceMotion) return undefined;

    let frame = 0;
    const onMove = (event) => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        const box = scene.getBoundingClientRect();
        const x = ((event.clientX - box.left) / box.width) * 2 - 1;
        const y = ((event.clientY - box.top) / box.height) * 2 - 1;
        scene.style.setProperty('--px', x.toFixed(3));
        scene.style.setProperty('--py', y.toFixed(3));
      });
    };
    scene.addEventListener('pointermove', onMove);
    return () => {
      cancelAnimationFrame(frame);
      scene.removeEventListener('pointermove', onMove);
    };
  }, []);

  return sceneRef;
}
