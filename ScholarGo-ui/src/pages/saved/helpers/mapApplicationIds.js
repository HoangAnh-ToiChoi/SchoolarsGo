/** Map id học bổng → id đơn ứng tuyển đầu tiên, để thẻ đã lưu biết "Mở đơn" hay "Tạo đơn". */
export function mapApplicationIds(applications) {
  const map = new Map();
  for (const app of applications ?? []) {
    const scholarshipId = app.scholarship?.id ?? app.scholarship_id;
    if (scholarshipId && !map.has(scholarshipId)) map.set(scholarshipId, app.id);
  }
  return map;
}
