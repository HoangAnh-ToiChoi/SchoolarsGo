import { METRIC_ANSWER_BY_LABEL, METRIC_CANNED_INTENTS } from '~/pages/chat/constants';

/**
 * Ai viết câu trả lời của lượt: 'llm' (model), 'code' (code soạn danh sách từ dữ liệu), 'canned' (câu soạn sẵn) hoặc null = chưa rõ.
 * Lấy theo `answerBy` chatbot báo. Chatbot bản cũ không báo (thiếu / null) thì chỉ câu chào và câu ngoài phạm vi là chắc chắn:
 * hai loại đó luôn dùng câu soạn sẵn. Giá trị lạ → null, không đoán.
 */
export function getAnswerBy(chatbot, intent) {
  const reported = chatbot?.answerBy;
  if (typeof reported === 'string' && Object.hasOwn(METRIC_ANSWER_BY_LABEL, reported)) return reported;
  if (reported !== null && reported !== undefined) return null;
  return METRIC_CANNED_INTENTS.includes(intent) ? 'canned' : null;
}
