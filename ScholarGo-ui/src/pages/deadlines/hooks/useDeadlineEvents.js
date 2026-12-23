import { useMemo } from 'react';

import { useApplications } from '~/hooks/useApplication';
import { useSavedScholarships } from '~/hooks/useScholarship';
import { buildDeadlineEvents } from '../helpers';

// Mốc thời gian của riêng người dùng cho trang Lịch hạn nộp
export function useDeadlineEvents() {
  const saved = useSavedScholarships();
  const applications = useApplications({ limit: 50 });

  const events = useMemo(
    () => buildDeadlineEvents(saved.data ?? [], applications.data?.items ?? []),
    [saved.data, applications.data]
  );

  const isLoading = saved.isLoading || applications.isLoading;
  const isError = saved.isError || applications.isError;
  const isOffline =
    !isLoading &&
    !isError &&
    events.length === 0 &&
    (saved.fetchStatus === 'paused' || applications.fetchStatus === 'paused');

  return {
    events,
    isLoading,
    isError,
    isOffline,
    refetch: () => {
      saved.refetch();
      applications.refetch();
    },
  };
}
