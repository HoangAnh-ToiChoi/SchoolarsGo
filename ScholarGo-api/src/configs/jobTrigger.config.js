// Khóa để admin server gọi chạy job ngay (nút "Chạy ngay" ở trang admin). Thiếu hoặc quá ngắn thì tắt hẳn /api/jobs
const MIN_KEY_LENGTH = 32;

function getJobTriggerKey() {
  const key = process.env.JOB_TRIGGER_KEY || '';
  return key.length >= MIN_KEY_LENGTH ? key : null;
}

export { getJobTriggerKey };
