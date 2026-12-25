/**
 * Định dạng tối giản của câu trả lời: **đậm**. Trả các đoạn `{ text, bold }` để render bằng React
 * (không dựng chuỗi HTML). Xuống dòng giữ nguyên trong text, nơi hiển thị dùng whitespace-pre-wrap.
 */
export function splitBoldText(text) {
  if (!text) return [];
  return String(text)
    .split(/(\*\*[^*\n]+\*\*)/)
    .filter(Boolean)
    .map((part) => {
      const bold = part.length > 4 && part.startsWith('**') && part.endsWith('**');
      return { text: bold ? part.slice(2, -2) : part, bold };
    });
}
