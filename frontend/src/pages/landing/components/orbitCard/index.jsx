import { motion } from 'framer-motion';

import SceneCard from '~/pages/landing/components/sceneCard';
import { useOrbitCard } from '~/pages/landing/hooks';

// Một thẻ học bổng bay trên quỹ đạo quanh nhân vật. Gốc tọa độ là tâm khung cảnh;
// khối bên trong lùi nửa kích thước để tâm thẻ nằm đúng điểm quỹ đạo.
export default function OrbitCard({ orbit, layoutRef, card }) {
  const { style, handlers } = useOrbitCard(orbit, layoutRef);

  return (
    <motion.li className="absolute left-0 top-0" style={style} {...handlers}>
      <div className="-translate-x-1/2 -translate-y-1/2">
        {card ? <SceneCard card={card} /> : <div className="h-24 w-32 animate-pulse rounded-tile border border-line bg-white shadow-float motion-reduce:animate-none md:w-36" />}
      </div>
    </motion.li>
  );
}
