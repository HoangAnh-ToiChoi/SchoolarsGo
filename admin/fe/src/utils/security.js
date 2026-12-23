const SAFE_PROTOCOLS = new Set(['http:', 'https:']);

// Chống XSS qua link: dữ liệu học bổng được kéo từ web ngoài nên URL có thể là "javascript:...", "data:...".
// Chỉ nhận URL tuyệt đối http, https; còn lại trả undefined (nơi dùng phải ẩn link).
export function safeUrl(url) {
  if (typeof url !== 'string' || !url.trim()) return undefined;
  try {
    const parsed = new URL(url.trim());
    return SAFE_PROTOCOLS.has(parsed.protocol) ? parsed.href : undefined;
  } catch {
    return undefined;
  }
}
