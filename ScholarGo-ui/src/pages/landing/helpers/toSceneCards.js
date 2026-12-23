import { getDeadlineLabel, getScope, scholarshipPath, SCOPE_LABELS } from '~/utils/scholarship';

import { getCardSubtitle } from './getCardSubtitle';

// Học bổng → dữ liệu hiển thị thẻ lơ lửng. Thẻ mẫu (isSample) không có đường dẫn vì không phải học bổng thật.
export function toSceneCards(scholarships, { today = new Date(), isSample = false } = {}) {
  return scholarships.map((scholarship) => {
    const { tone, short } = getDeadlineLabel(scholarship.deadline, today);
    const scope = getScope(scholarship);
    return {
      id: scholarship.id,
      title: scholarship.title,
      subtitle: getCardSubtitle(scholarship),
      tone,
      deadlineText: short,
      scope,
      scopeLabel: SCOPE_LABELS[scope],
      to: isSample ? null : scholarshipPath(scholarship),
    };
  });
}
