import { splitBoldText } from './splitBoldText';

/**
 * Chữ để chép của một câu trả lời: bỏ dấu ** của chữ đậm, giữ xuống dòng, số nguồn [n] và link đầy đủ.
 * Chuỗi rỗng = không có nút sao chép: câu hỏi của người dùng, câu trả lời đang chạy hoặc hỏng giữa chừng (chưa thành tin nên chưa có `id`).
 */
export function getCopyText({ id, role, content }) {
  if (role !== 'assistant' || !id) return '';
  const text = splitBoldText(content).map((part) => part.text).join('');
  return text.trim();
}
