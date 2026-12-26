const DAY = /^\d{4}-\d{2}-\d{2}$/;

/** Chuỗi 'YYYY-MM-DD' của một ngày có thật, còn lại → null. '2027-02-30' đúng dạng nhưng làm hỏng trang khi định dạng. */
function toDay(value) {
  if (typeof value !== 'string' || !DAY.test(value)) return null;
  const time = Date.parse(`${value}T00:00:00Z`);
  const isReal = !Number.isNaN(time) && new Date(time).toISOString().startsWith(value);
  return isReal ? value : null;
}

export default toDay;
