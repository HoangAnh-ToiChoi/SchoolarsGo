// Quy ước hook server-state (useQuery): KHÔNG trả nguyên body `{ success, data, message, meta }`.
// - Endpoint không có `meta` → hook trả payload (`body.data`): object, mảng hoặc null.
// - Endpoint có `meta` (phân trang, đếm chưa đọc) → hook trả `{ items, meta }`.
// Mutation sửa cache (setQueryData, cập nhật lạc quan) cũng giữ đúng dạng này.

/** Payload của response axios: `body.data`; thiếu thì null. */
export function toPayload(response) {
  const body = response?.data;
  return body?.data ?? null;
}

/** Danh sách kèm meta: `{ items, meta }`; thiếu meta thì null. */
export function toPage(response) {
  const body = response?.data;
  const items = Array.isArray(body?.data) ? body.data : [];
  return { items, meta: body?.meta ?? null };
}
