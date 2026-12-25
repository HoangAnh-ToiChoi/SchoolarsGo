import { SUPABASE_MAX_ROWS } from '~/constants/supabase.js';

/** Đọc hết mọi trang (PostgREST cắt ở 1000 dòng). `buildQuery` dựng lại truy vấn có thứ tự cố định cho từng trang. */
async function fetchAllPages(buildQuery) {
  const rows = [];
  let hasMore = true;

  while (hasMore) {
    const query = buildQuery();
    const last = rows.length + SUPABASE_MAX_ROWS - 1;
    const { data, error } = await query.range(rows.length, last);
    if (error) throw error;

    rows.push(...data);
    hasMore = data.length === SUPABASE_MAX_ROWS;
  }

  return rows;
}

export { fetchAllPages };
