import { useState } from 'react';

import { SAMPLE_SCENE_SCHOLARSHIPS } from '../constants';
import { pickSceneScholarships, toSceneCards } from '../helpers';
import { useUpcomingScholarships } from './useUpcomingScholarships';

// Thẻ cho cảnh mở đầu: học bổng thật sắp hết hạn; lỗi hoặc rỗng thì thẻ mẫu
export function useSceneCards() {
  const [today] = useState(() => new Date());
  const { data, isLoading, isError } = useUpcomingScholarships(today);

  const picked = pickSceneScholarships({ items: data ?? [], isLoading, isError, samples: SAMPLE_SCENE_SCHOLARSHIPS });
  const isSample = picked.status === 'sample';
  const cards = toSceneCards(picked.scholarships, { today, isSample });

  return { status: picked.status, cards };
}
