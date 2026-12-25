import { toSearchText } from './toSearchText';

/** Mục ứng với giá trị đã lưu, kể cả dữ liệu cũ gõ tay ("Nhật", "UK"). Không nhận ra → null. */
export function findOption(options, value) {
  const wanted = toSearchText(value);
  if (!wanted) return null;

  return options.find((option) => {
    const names = [option.value, option.label, ...(option.aliases ?? [])];
    return names.some((name) => toSearchText(name) === wanted);
  }) ?? null;
}
