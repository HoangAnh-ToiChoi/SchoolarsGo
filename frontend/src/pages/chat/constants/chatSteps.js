// Bước của chatbot (sự kiện SSE `step`) → nhãn hiện cho người dùng
export const STEP_LABEL = Object.freeze({
  understand: 'Đang hiểu câu hỏi',
  retrieve: 'Đang tìm tài liệu liên quan',
  rerank: 'Đang chọn nguồn phù hợp nhất',
  generate: 'Đang viết câu trả lời',
});

export const STEP_FALLBACK_LABEL = 'Đang kết nối trợ lý';
