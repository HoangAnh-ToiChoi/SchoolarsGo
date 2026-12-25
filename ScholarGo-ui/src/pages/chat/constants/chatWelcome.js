// Màn chào của hội thoại chưa có tin, theo chế độ trả lời (helpers/getChatWelcome)
export const WELCOME_TITLE = 'Bạn muốn hỏi gì về học bổng?';
export const AI_WELCOME = 'Trợ lý trả lời dựa trên dữ liệu của ScholarsGo và ghi số nguồn [n] để bạn kiểm tra lại.';
export const BASIC_WELCOME = 'Chế độ cơ bản tìm học bổng đang mở trên ScholarsGo theo nước, bậc học, GPA và IELTS trong câu hỏi hoặc hồ sơ của bạn.';
export const BASIC_SCHOLARSHIP_WELCOME = 'Chế độ cơ bản cho bạn biết hạn nộp, giá trị, yêu cầu GPA và IELTS của học bổng này.';
export const AI_OFF_NOTE = 'Trợ lý AI đang tắt.';
export const ENABLE_AI_NOTE = 'Bật trợ lý AI để hỏi tự do và có câu trả lời kèm nguồn.';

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

// Chế độ cơ bản chỉ lọc theo nước, bậc học, GPA, IELTS: chỉ gợi ý câu nó trả lời được. Ba câu này có test ở
// ScholarGo-api/tests/contracts/chatService.contract.test.js, đổi thì sửa cả hai nơi
export const BASIC_QUESTIONS = Object.freeze([
  'Học bổng Nhật thạc sĩ GPA 3.2',
  'Học bổng Úc IELTS 6.5',
  'Gợi ý học bổng theo hồ sơ của mình',
]);
export const BASIC_SCHOLARSHIP_QUESTIONS = Object.freeze([
  'Hạn nộp và giá trị học bổng là bao nhiêu?',
  'Học bổng này yêu cầu GPA và IELTS bao nhiêu?',
]);
