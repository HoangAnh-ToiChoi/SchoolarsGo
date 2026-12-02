import { useSearchParams } from 'react-router-dom';

import { getDashboardTab } from '~/pages/dashboard/helpers';

// Tab nằm trên URL để nơi khác (chuông thông báo) dẫn thẳng tới tab hồ sơ
export function useDashboardTab() {
  const [searchParams, setSearchParams] = useSearchParams();
  const openTab = (tab) => setSearchParams({ tab }, { replace: true });
  return [getDashboardTab(searchParams), openTab];
}
