// "vn, la ,KH" → ['VN', 'LA', 'KH'], bỏ trùng; ô trống → [] (server lưu NULL = chưa rõ quốc tịch)
export function parseCountryCodes(text) {
  const parts = String(text ?? '').split(',');
  const codes = parts.map((part) => part.trim().toUpperCase()).filter(Boolean);

  return [...new Set(codes)];
}
