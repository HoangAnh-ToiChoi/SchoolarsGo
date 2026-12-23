import { useQuery } from '@tanstack/react-query';

import adminService from '~/services/admin.service';
import { toPayload } from '~/utils/apiPayload';

export const useSummary = () =>
  useQuery({ queryKey: ['stats', 'summary'], queryFn: () => adminService.getSummary().then(toPayload) });

export const useCharts = () =>
  useQuery({ queryKey: ['stats', 'charts'], queryFn: () => adminService.getCharts().then(toPayload) });
