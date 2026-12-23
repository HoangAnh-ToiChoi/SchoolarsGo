// Màn kế tiếp khi đi delta bước (±1), không vượt đầu / cuối. Trả về chính current nếu đã ở mép.
export function stepIndex(current, delta, count) {
  return Math.min(count - 1, Math.max(0, current + delta));
}

// Hướng bay giữa hai màn: 1 = đi xuống (mọi thứ bay lên), -1 = đi ngược (màn hiện tại chìm xuống)
export function liftDirection(from, to) {
  return to >= from ? 1 : -1;
}
