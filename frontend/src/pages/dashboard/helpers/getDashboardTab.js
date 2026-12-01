import { DASHBOARD_TAB } from '~/pages/dashboard/constants';

/** Tab đang mở theo ?tab= trên URL; thiếu hoặc lạ thì về tổng quan. */
export function getDashboardTab(searchParams) {
  const requested = searchParams.get('tab');
  const known = Object.values(DASHBOARD_TAB).includes(requested);
  return known ? requested : DASHBOARD_TAB.overview;
}
