import DOMPurify from 'dompurify';

// File riêng, tách khỏi security.js: header nào cũng cần safeUrl, để chung thì DOMPurify nằm trong gói JS đầu của mọi trang
// Chống XSS khi buộc phải render HTML: chỉ giữ các thẻ được liệt kê, bỏ toàn bộ thuộc tính
export function sanitizeHtml(html, allowedTags = ['strong', 'em', 'br', 'p', 'ul', 'ol', 'li']) {
  return DOMPurify.sanitize(html, { ALLOWED_TAGS: allowedTags, ALLOWED_ATTR: [] });
}
