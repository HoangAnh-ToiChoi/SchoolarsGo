// Bảng "Số đo lượt này" dưới câu trả lời: dựng từ sự kiện SSE `metrics` (backend chatAiTurn.service.js,
// mẫu contracts/chat/turnMetrics.json). Chỉ hiện số đã đo trong chính lượt đó; thiếu thì ghi rõ bằng chữ, không ghi 0.

// Chưa có lượt nào trong phiên này có số đo
export const NO_TURN_METRICS = Object.freeze({});

export const METRICS_TITLE = 'Số đo lượt này';

export const METRIC_MODE_LABEL = Object.freeze({
  ai: 'Trợ lý AI (RAG)',
  basic: 'Chế độ cơ bản (tra cứu theo luật, không gọi model)',
});

// Phân loại câu hỏi của chatbot (`intent` trong sự kiện `done`). Giá trị lạ → METRIC_MISSING.unknown, không in nguyên văn
export const METRIC_INTENT_LABEL = Object.freeze({
  sql: 'Hỏi danh sách (tra cứu SQL)',
  rag: 'Hỏi cần tra tài liệu (RAG)',
  hybrid: 'Kết hợp SQL và RAG',
  greeting: 'Chào hỏi (câu trả lời soạn sẵn)',
  outOfScope: 'Ngoài phạm vi học bổng (câu trả lời soạn sẵn)',
});
// Hai loại này chatbot trả lời bằng câu soạn sẵn: không có bước viết câu trả lời
export const METRIC_CANNED_INTENTS = Object.freeze(['greeting', 'outOfScope']);

export const METRIC_RERANK_LABEL = Object.freeze({
  none: 'tắt, giữ thứ tự truy xuất',
  bge: 'bge-reranker-v2-m3',
});

// Các bước chatbot đo độ trễ (khóa của `latencyMs`), theo thứ tự chạy
export const METRIC_STEPS = Object.freeze([
  { key: 'understand', label: 'Hiểu câu hỏi' },
  { key: 'sql', label: 'Tra cứu SQL' },
  { key: 'rag', label: 'Tìm tài liệu' },
  { key: 'rerank', label: 'Xếp hạng lại' },
  { key: 'generate', label: 'Viết câu trả lời' },
]);

// Số tài liệu mỗi bước trả về (khóa của `found`)
export const METRIC_FOUND = Object.freeze([
  { key: 'sql', label: 'Tra cứu SQL trả về' },
  { key: 'rag', label: 'Tìm tài liệu trả về' },
  { key: 'rerank', label: 'Giữ lại sau xếp hạng lại' },
]);

// Chữ thay cho số không có: mỗi trường hợp một cách nói, không dùng 0
export const METRIC_MISSING = Object.freeze({
  notMeasured: 'chưa đo được',
  notRun: 'không chạy',
  canned: 'không chạy (câu trả lời soạn sẵn)',
  noChatbot: 'chatbot chưa gửi số đo từng bước',
  noPrice: 'chưa có trong bảng giá',
  unknown: 'chưa rõ',
});
