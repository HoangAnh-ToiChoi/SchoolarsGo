// Chọn nguồn thẻ cho cảnh mở đầu: có học bổng thật thì dùng, API lỗi hoặc rỗng thì dùng thẻ mẫu
export function pickSceneScholarships({ items, isLoading, isError, samples }) {
  if (isLoading) return { status: 'loading', scholarships: [] };
  if (isError || items.length === 0) return { status: 'sample', scholarships: samples };
  return { status: 'live', scholarships: items };
}
