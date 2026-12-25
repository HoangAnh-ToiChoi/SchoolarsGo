// Thiết kế ragChatbot.md mục 7: laptop tắt / hàng đợi đầy → Express trả lời bằng chế độ cơ bản
export const BASIC_MODE_LABEL = 'Trợ lý AI đang tắt — chế độ cơ bản';
// Nhãn câu trả lời chế độ cơ bản (laptop tắt hoặc người dùng chưa đồng ý dùng AI) và trạng thái khi chưa đồng ý
export const BASIC_LABEL = 'Chế độ cơ bản';
// Nhãn câu trả lời chế độ cơ bản theo lý do Express gửi trong sự kiện `mode` (backend CHAT_AI_BASIC_REASONS)
export const BASIC_REASON_LABEL = Object.freeze({
  noConsent: 'Chế độ cơ bản — bạn chưa bật trợ lý AI',
  offline: BASIC_MODE_LABEL,
  busy: 'Trợ lý AI đang bận — chế độ cơ bản',
  dailyLimit: 'Bạn đã hết lượt hỏi AI trong 24 giờ — chế độ cơ bản',
});

// Tình trạng hạn nộp trên thẻ nguồn, khớp DEADLINE_STATES của backend
export const DEADLINE_STATE_LABELS = Object.freeze({
  open: 'Còn nhận hồ sơ',
  closed: 'Đã hết hạn nộp',
  reopening: 'Đợt này đã đóng, sẽ mở lại',
  unknown: 'Chưa rõ hạn nộp, xem trang chính thức',
});
export const DEADLINE_KIND_LABELS = Object.freeze({
  scholarship: 'hạn học bổng',
  admission: 'hạn nộp đơn vào trường',
});
// Mốc có ngày đã qua hết, đợt sau chưa có ngày
export const NEXT_ROUND_UNKNOWN = 'Đã qua hạn gần nhất, chưa rõ đợt sau';
export const SCHOOL_DEADLINES_PASSED = 'Hạn nộp đơn vào trường đã qua, hỏi trường trước khi nộp';

// Trang chính thức, đã kiểm mở được (22/12/2026); dẫn trong hộp thoại đồng ý vì câu hỏi được gửi tới Groq
export const GROQ_PRIVACY_URL = 'https://groq.com/privacy-policy';

// Tên tạm của hội thoại chưa có tin, cũng là chữ trên nút tạo hội thoại
export const NEW_CONVERSATION_LABEL = 'Hội thoại mới';

// Dòng nhắc dưới ô nhập
export const COMPOSER_HINT = 'Nhấn Enter để gửi, Shift+Enter để xuống dòng · Trả lời chỉ dựa trên dữ liệu học bổng có trên ScholarsGo';
export const COPY_FAILED_MESSAGE = 'Trình duyệt không cho sao chép. Bạn bôi chọn câu trả lời rồi chép tay nhé.';

export const STREAM_BROKEN_MESSAGE = 'Mất kết nối khi đang nhận câu trả lời. Bạn thử gửi lại nhé.';
export const TURN_IN_PROGRESS_MESSAGE = 'Câu hỏi trước vẫn đang được trả lời (có thể ở một tab khác). Chờ xong rồi gửi lại nhé.';
export const SEND_FAILED_MESSAGE = 'Không gửi được câu hỏi, vui lòng thử lại.';

export const SUGGESTED_QUESTIONS = Object.freeze([
  'Học bổng thạc sĩ ở Nhật cần GPA bao nhiêu?',
  'Học bổng nào ở Úc còn hạn nộp trong 3 tháng tới?',
  'Viết bài luận xin học bổng cần chuẩn bị gì?',
]);

export const SCHOLARSHIP_QUESTIONS = Object.freeze([
  'Học bổng này cần những giấy tờ gì?',
  'Hạn nộp và giá trị học bổng là bao nhiêu?',
  'Mình có đủ điều kiện IELTS và GPA không?',
]);
