const SIGNIFICANT = new Intl.NumberFormat('vi-VN', { maximumSignificantDigits: 3 });

/** Chi phí → "0,000838 USD": ba chữ số có nghĩa, số rất nhỏ không bị làm tròn thành 0. */
export function formatUsd(value) {
  return `${value === 0 ? '0' : SIGNIFICANT.format(value)} USD`;
}
