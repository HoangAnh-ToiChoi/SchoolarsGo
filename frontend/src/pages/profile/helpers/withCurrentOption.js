// Giá trị đã lưu không có trong danh sách (dữ liệu cũ, mã ngoài ISO) vẫn phải hiện đúng trên ô chọn:
// thêm một dòng cho nó lên đầu, nếu không <select> sẽ hiện như chưa chọn
export function withCurrentOption(options, value, toLabel = (code) => code) {
  if (!value) return options;
  if (options.some((option) => option.value === value)) return options;

  return [{ value, label: toLabel(value) }, ...options];
}
