export const INGESTION_COLUMNS = [
  { label: 'Nguồn' }, { label: 'Bắt đầu' }, { label: 'Đọc được', isRight: true }, { label: 'Thêm mới', isRight: true },
  { label: 'Cập nhật', isRight: true }, { label: 'Bị loại', isRight: true }, { label: 'Kết quả' },
];

export const INGESTION_JOB = 'ingestion';
export const INGESTION_STATUS_KEY = ['ingestionStatus'];
// Một lượt kéo mất vài phút: đang chạy thì hỏi lại server mỗi 5 giây, xong thì thôi
export const STATUS_POLL_MS = 5000;

export const RUN_CONFIRM = {
  title: 'Kéo học bổng ngay?',
  description: 'Lấy bài mới hoặc vừa sửa từ 5 trang nguồn, lọc và chống trùng như lịch tự chạy, rồi lưu thẳng vào danh sách học bổng. Sinh viên đang theo dõi bộ lọc khớp sẽ nhận thông báo thật.',
  confirmLabel: 'Kéo ngay',
};

export const INGESTION_SELECTS = [
  { key: 'result', label: 'Mọi kết quả', options: [{ value: 'ok', label: 'Thành công' }, { value: 'failed', label: 'Có lỗi' }] },
];
