// Ô lịch tháng: ô trống đầu tháng (null) rồi các ngày 1..days. firstWeekday: 0 = thứ Hai.
export function buildMonthCells({ firstWeekday, days }) {
  const blanks = Array.from({ length: firstWeekday }, () => null);
  const dates = Array.from({ length: days }, (_, index) => index + 1);
  return [...blanks, ...dates];
}
