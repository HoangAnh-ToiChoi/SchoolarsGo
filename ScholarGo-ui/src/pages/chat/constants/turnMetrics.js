// Bảng "Số đo lượt này" dưới câu trả lời: dựng từ sự kiện SSE `metrics` (backend chatAiTurn.service.js,
// mẫu contracts/chat/turnMetricsPage.json). Chỉ hiện số đã đo trong chính lượt đó; thiếu thì ghi rõ bằng chữ, không ghi 0.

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
  greeting: 'Chào hỏi',
  outOfScope: 'Ngoài phạm vi học bổng',
});
// Chatbot bản cũ không báo ai viết câu trả lời (`answerBy`): riêng hai loại này luôn dùng câu soạn sẵn
export const METRIC_CANNED_INTENTS = Object.freeze(['greeting', 'outOfScope']);
// Hai loại này chatbot cho tra cứu SQL và tìm tài liệu chạy cùng lúc (chatbot graph/routing.py); loại `sql` chạy lần lượt
export const METRIC_PARALLEL_INTENTS = Object.freeze(['rag', 'hybrid']);

// Ai viết câu trả lời (`answerBy` của chatbot)
export const METRIC_ANSWER_BY_LABEL = Object.freeze({
  llm: 'model LLM viết',
  code: 'code soạn từ dữ liệu tra cứu, không gọi model',
  canned: 'câu soạn sẵn, không gọi model',
});
// Dòng thời gian của bước viết gọi đúng người viết: code soạn danh sách mất khoảng 1 ms, không được đọc thành "model sinh trong 1 ms"
export const METRIC_WRITE_LABEL = Object.freeze({
  llm: 'Viết câu trả lời (model LLM)',
  code: 'Viết câu trả lời (code soạn, không gọi model)',
});
export const METRIC_WRITE_FALLBACK_LABEL = 'Viết câu trả lời';
// Lượt model không viết câu trả lời: token còn lại chỉ có thể của bước hiểu câu hỏi (bước duy nhất khác có gọi model)
export const METRIC_ANSWERS_WITHOUT_LLM = Object.freeze(['code', 'canned']);

export const METRIC_RERANK_LABEL = Object.freeze({
  none: 'tắt, giữ thứ tự truy xuất',
  bge: 'bge-reranker-v2-m3',
});
// Bước sau tìm tài liệu được gọi đúng việc nó làm ở lượt đó: RERANK=none không chạy model xếp hạng nào, chỉ giữ các đoạn đầu
// theo thứ tự truy xuất. `time`: nhãn dòng thời gian, `found`: nhãn dòng số tài liệu
export const METRIC_RERANK_STEP_LABEL = Object.freeze({
  bge: Object.freeze({ time: 'Xếp hạng lại', found: 'Giữ lại sau xếp hạng lại' }),
  none: Object.freeze({ time: 'Cắt bớt tài liệu (không xếp hạng lại)', found: 'Giữ lại sau khi cắt bớt (không xếp hạng lại)' }),
});
export const METRIC_RERANK_STEP_FALLBACK_LABEL = Object.freeze({
  time: 'Xếp hạng lại hoặc cắt bớt (chưa rõ kiểu)',
  found: 'Giữ lại sau xếp hạng lại hoặc cắt bớt (chưa rõ kiểu)',
});

// Các bước chatbot đo độ trễ trước bước xếp hạng và bước viết (khóa của `latencyMs`), theo thứ tự chạy.
// `always`: lượt nào cũng qua bước này, thiếu số là "chưa đo được" chứ không phải "không chạy".
// `queue` bấm giờ từ lúc chatbot nhận câu hỏi tới lúc bước đầu tiên bắt đầu: không ai chờ trước vẫn có thời gian khởi động lượt
// (lượt chạy thật 25/12/2026: 99 ms ở lượt đầu sau khi bật dịch vụ, 6 ms ở lượt sau), nên nhãn không gọi cả khoảng đó là chờ hàng đợi
export const METRIC_STEPS = Object.freeze([
  { key: 'queue', label: 'Trước bước đầu tiên (chờ hàng đợi và khởi động lượt)', always: true },
  { key: 'understand', label: 'Hiểu câu hỏi', always: true },
  { key: 'sql', label: 'Tra cứu SQL', always: false },
  { key: 'rag', label: 'Tìm tài liệu', always: false },
]);

// Số tài liệu mỗi bước tra cứu trả về (khóa của `found`): chưa phải số được đưa vào câu trả lời
export const METRIC_FOUND = Object.freeze([
  { key: 'sql', label: 'Tra cứu SQL trả về' },
  { key: 'rag', label: 'Tìm tài liệu trả về' },
]);

// `dataVersion` rỗng: chatbot chạy trên bộ dữ liệu mặc định (DATA_VERSION bỏ trống)
export const METRIC_DEFAULT_DATA_LABEL = 'mặc định (bản đồng bộ từ ScholarsGo)';

// Dòng ghi chú dưới một nhóm: giải thích cách đọc số, không phải số đo
export const METRIC_NOTE = Object.freeze({
  parallel: 'Ghi chú: tra cứu SQL và tìm tài liệu chạy song song, nên cộng các bước lại không ra đúng thời gian cả lượt.',
  understandTokens: 'Ghi chú: lượt này model không viết câu trả lời, token (nếu có) là của lần gọi model ở bước hiểu câu hỏi.',
});

// Chữ thay cho số không có: mỗi trường hợp một cách nói, không dùng 0
export const METRIC_MISSING = Object.freeze({
  notMeasured: 'chưa đo được',
  notRun: 'không chạy',
  canned: 'không chạy (câu trả lời soạn sẵn)',
  noChatbot: 'chatbot chưa gửi số đo từng bước',
  noPrice: 'chưa có trong bảng giá',
  noPriceDate: 'chưa rõ ngày bảng giá',
  unknown: 'chưa rõ',
});
