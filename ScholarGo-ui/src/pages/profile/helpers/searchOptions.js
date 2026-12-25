import { toSearchText } from './toSearchText';

// Khớp từ đầu một chữ: gõ "ha" ra Hà Lan, Hàn Quốc, không ra Thái Lan
function matchesQuery(option, query) {
  const names = [option.value, option.label, ...(option.aliases ?? [])];
  return names.some((name) => ` ${toSearchText(name)}`.includes(` ${query}`));
}

/** Tối đa `limit` mục khớp chữ đang gõ (không phân biệt dấu, hoa thường). Chưa gõ gì → mảng rỗng. */
export function searchOptions(options, text, limit) {
  const query = toSearchText(text);
  if (!query) return [];

  return options.filter((option) => matchesQuery(option, query)).slice(0, limit);
}
