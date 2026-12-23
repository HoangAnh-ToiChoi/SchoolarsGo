import { useQuery } from '@tanstack/react-query';

import { scholarshipService } from '~/services/scholarship.service';
import { toPage } from '~/utils/apiPayload';
import { sortByDeadline } from '~/utils/scholarship';

import { buildUpcomingParams } from '../helpers';

// Học bổng sắp hết hạn cho landing, xếp hạn gần nhất lên đầu
export function useUpcomingScholarships(today) {
  const params = buildUpcomingParams(today);
  return useQuery({
    queryKey: ['scholarships', 'upcoming', params],
    queryFn: () => scholarshipService.getAll(params).then(toPage),
    select: (page) => sortByDeadline(page.items),
    staleTime: 1000 * 60 * 10,
  });
}
