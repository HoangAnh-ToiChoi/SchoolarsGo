/** "Hàn Quốc" → "han quoc": bỏ dấu, chữ thường, để gõ không dấu vẫn tìm được. */
export function toSearchText(value) {
  const unaccented = String(value ?? '').normalize('NFD').replace(/\p{M}/gu, '');
  return unaccented.replace(/đ/gi, 'd').toLowerCase().trim();
}
