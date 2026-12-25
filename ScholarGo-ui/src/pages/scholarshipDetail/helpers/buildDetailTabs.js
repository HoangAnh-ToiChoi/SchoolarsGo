export const ELIGIBILITY_TAB = Object.freeze({
  id: 'fitCheck',
  title: 'Bạn có đủ điều kiện?',
  kind: 'eligibility',
});

// Dựng danh sách tab ở trang chi tiết học bổng: luôn chèn tab "Bạn có đủ điều kiện?"
// ngay kế bên "Tổng quan" (hoặc ở đầu nếu học bổng chưa có tóm tắt).
export function buildDetailTabs(sections = []) {
  const list = (sections ?? []).map((section) => ({ ...section, kind: 'section' }));
  const overviewIndex = list.findIndex((item) => item.id === 'overview');
  const insertAt = overviewIndex >= 0 ? overviewIndex + 1 : 0;
  return [...list.slice(0, insertAt), ELIGIBILITY_TAB, ...list.slice(insertAt)];
}
