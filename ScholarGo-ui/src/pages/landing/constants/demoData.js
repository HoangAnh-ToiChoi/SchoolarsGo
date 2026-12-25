// Dữ liệu minh họa cho các màn demo (không phải dữ liệu người dùng thật). tone theo TONE_CLASS ở utils/palette.

export const DEMO_PROFILE = {
  initial: 'L',
  name: 'Hồ sơ của Lan',
  meta: 'Năm 4, Công nghệ thông tin',
  rows: [
    { label: 'GPA', value: '3.4 / 4' },
    { label: 'IELTS', value: '6.5' },
    { label: 'Muốn đi', value: 'Nhật, Hàn' },
    { label: 'Bậc', value: 'Thạc sĩ' },
  ],
};

export const DEMO_MATCHES = [
  { title: 'MEXT Nhật Bản', reason: 'Khớp GPA, ngành, quốc gia', score: 92 },
  { title: 'KGSP Hàn Quốc', reason: 'Khớp GPA, IELTS', score: 85 },
  { title: 'Ajinomoto', reason: 'Khớp ngành, hạn gần', score: 78 },
];

export const COMPARE_CRITERIA = ['Giá trị', 'Hạn nộp', 'GPA tối thiểu', 'IELTS', 'Thời gian'];

// best: chỉ số các dòng mà học bổng này có lợi nhất
export const COMPARE_COLUMNS = [
  { title: 'MEXT', values: ['Toàn phần + sinh hoạt', '30/05', '3.0', 'Không bắt buộc', '2 năm'], best: [0, 3] },
  { title: 'Chevening', values: ['Toàn phần', '05/11', '3.2', '6.5', '1 năm'], best: [1] },
  { title: 'KGSP', values: ['Toàn phần', '15/03', '3.2', '5.5', '2 năm'], best: [2] },
];

export const DEMO_MONTH = {
  title: 'Tháng 5 / 2027',
  firstWeekday: 5, // ngày 1 rơi vào thứ Bảy (0 = thứ Hai)
  days: 31,
  marks: { 12: 'open', 19: 'soon', 30: 'urgent' },
  highlight: 30,
  weekdays: ['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN'],
};

export const DEMO_REMINDER = { title: 'MEXT còn 7 ngày', detail: 'Email nhắc trước hạn nộp' };

export const DEMO_PIPELINE = [
  { stage: 'Đã lưu', title: 'Rotary', tone: 'open' },
  { stage: 'Đang chuẩn bị', title: 'Chevening', tone: 'soon' },
  { stage: 'Đã nộp', title: 'MEXT', tone: 'urgent' },
];

export const DEMO_CHAT = {
  question: 'Em GPA 3.4, IELTS 6.5, muốn học thạc sĩ ở Nhật thì nên nộp cái nào trước ạ?',
  answerLead: 'Với hồ sơ này, nên ưu tiên',
  answerFirst: 'MEXT',
  answerMiddle: '(hạn 30/05, khớp 92%), rồi tới',
  answerSecond: 'Ajinomoto',
  answerTail: '. Chuẩn bị trước thư giới thiệu và kế hoạch nghiên cứu nhé.',
  suggestions: [
    { title: 'MEXT Nhật Bản', meta: 'Toàn phần', deadline: 'Còn 18 ngày', tone: 'soon' },
    { title: 'Ajinomoto', meta: 'Thạc sĩ', deadline: 'Còn 9 ngày', tone: 'urgent' },
  ],
};

// Kích thước gốc ảnh nhân vật (giữ chỗ đúng tỉ lệ trước khi ảnh tải xong)
export const STUDENT_IMAGE = {
  width: 1024,
  height: 1024,
  alt: 'Cậu sinh viên áo khoác đỏ đeo tai nghe, chống cằm nhìn vào laptop',
};
