import { useMemo } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';

import { ROUTES } from '~/utils/routes';
import { FILTER_KEYS, toQueryString } from '~/utils/scholarshipFilter';

// Bộ lọc lưu trên URL của trang chủ: /?search=DAAD&degree=Master&page=2
export function readFilters(searchParams) {
  return FILTER_KEYS.reduce((filters, key) => {
    const value = searchParams.get(key)?.trim();
    if (value) filters[key] = value;
    return filters;
  }, {});
}

// Nguồn sự thật duy nhất cho từ khóa + bộ lọc: thanh tìm kiếm trên header và trang chủ cùng dùng
export function useScholarshipFilters() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();

  const filters = useMemo(() => readFilters(searchParams), [searchParams]);
  const page = Math.max(1, Number(searchParams.get('page')) || 1);

  // Áp dụng bộ lọc mới → luôn về trang chủ, trang 1
  const apply = (next) => navigate({ pathname: ROUTES.home, search: toQueryString(next) });

  return {
    filters,
    page,
    activeCount: Object.keys(filters).length,
    apply,
    removeFilter: (key) => apply({ ...filters, [key]: undefined }),
    clearAll: () => apply({}),
    setPage: (nextPage) => navigate({ pathname: ROUTES.home, search: toQueryString(filters, nextPage) }),
  };
}
