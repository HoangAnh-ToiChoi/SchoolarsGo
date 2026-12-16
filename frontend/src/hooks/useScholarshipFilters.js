import { useMemo } from 'react';
import { useSelector } from 'react-redux';
import { useNavigate, useSearchParams } from 'react-router-dom';

import { selectIsAuthenticated } from '~/store/slices/authSlice';
import { ROUTES } from '~/utils/routes';
import { FILTER_KEYS, toQueryString } from '~/utils/scholarshipFilter';

// Bộ lọc lưu trên URL trang khám phá học bổng: /?search=DAAD hoặc /scholarships?search=DAAD (với khách)
export function readFilters(searchParams) {
  return FILTER_KEYS.reduce((filters, key) => {
    const value = searchParams.get(key)?.trim();
    if (value) filters[key] = value;
    return filters;
  }, {});
}

// Nguồn sự thật duy nhất cho từ khóa + bộ lọc: thanh tìm kiếm trên header và trang học bổng cùng dùng
export function useScholarshipFilters() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const isAuthenticated = useSelector(selectIsAuthenticated);
  // Khách lọc/xóa lọc sẽ ở lại /scholarships (trong UserLayout), tránh bị đẩy ngược về Landing Page ở '/'
  const explorerPath = isAuthenticated ? ROUTES.home : ROUTES.scholarships;

  const filters = useMemo(() => readFilters(searchParams), [searchParams]);
  const page = Math.max(1, Number(searchParams.get('page')) || 1);

  // Áp dụng bộ lọc mới → luôn về trang khám phá học bổng, trang 1
  const apply = (next) => navigate({ pathname: explorerPath, search: toQueryString(next) });

  return {
    filters,
    page,
    activeCount: Object.keys(filters).length,
    apply,
    removeFilter: (key) => apply({ ...filters, [key]: undefined }),
    clearAll: () => apply({}),
    setPage: (nextPage) => navigate({ pathname: explorerPath, search: toQueryString(filters, nextPage) }),
  };
}
