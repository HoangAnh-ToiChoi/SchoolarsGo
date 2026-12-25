// 125 giây -> "2 phút 05 giây", 120 -> "2 phút", 59 -> "59 giây"
export function formatRetryAfter(totalSeconds) {
  const seconds = Math.max(Math.ceil(totalSeconds), 0);
  const minutes = Math.floor(seconds / 60);
  const rest = seconds % 60;

  if (minutes === 0) return `${rest} giây`;
  if (rest === 0) return `${minutes} phút`;
  return `${minutes} phút ${String(rest).padStart(2, '0')} giây`;
}
