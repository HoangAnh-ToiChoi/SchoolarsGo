import { useState } from 'react';

import { buildListFilters } from '~/utils/listFilters';

/** Tìm kiếm + bộ lọc + số trang của một danh sách. Đổi điều kiện nào cũng quay về trang 1. */
export function useListFilters() {
  const [page, setPage] = useState(1);
  const [searchInput, setSearchInput] = useState('');
  const [search, setSearch] = useState('');
  const [values, setValues] = useState({});

  const submitSearch = (event) => {
    event.preventDefault();
    setSearch(searchInput.trim());
    setPage(1);
  };

  const setValue = (key, value) => {
    setValues((current) => ({ ...current, [key]: value }));
    setPage(1);
  };

  return {
    filters: buildListFilters({ page, search, ...values }),
    setPage,
    toolbarProps: { searchInput, setSearchInput, submitSearch, values, setValue },
  };
}
