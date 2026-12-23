import { PAGE_SIZE } from '~/utils/constants';

// Bộ lọc gửi API: bỏ hẳn trường rỗng để server không lọc theo chuỗi trống
export function buildListFilters({ page, ...values }) {
  const filled = Object.entries(values).filter(([, value]) => Boolean(value));
  return { page, limit: PAGE_SIZE, ...Object.fromEntries(filled) };
}
