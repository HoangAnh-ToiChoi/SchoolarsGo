/** Lượt kéo vừa xong → { ok, text } để báo cho admin. lastRun null khi server khởi động lại giữa chừng. */
export function describeRun(lastRun) {
  if (!lastRun) return { ok: false, text: 'Lượt kéo bị ngắt giữa chừng, hãy kéo lại' };
  if (lastRun.error) return { ok: false, text: 'Kéo học bổng bị lỗi, xem log ScholarGo-api' };

  const { sources } = lastRun;
  const inserted = sources.reduce((sum, source) => sum + source.inserted, 0);
  const updated = sources.reduce((sum, source) => sum + source.updated, 0);
  const failed = sources.filter((source) => source.error).map(({ source }) => source);
  const text = `Kéo xong: thêm ${inserted}, cập nhật ${updated} học bổng`;

  if (failed.length > 0) return { ok: false, text: `${text}. Nguồn lỗi: ${failed.join(', ')}` };
  return { ok: true, text };
}
