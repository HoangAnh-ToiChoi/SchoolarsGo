// Khóa để admin server gọi chạy job ngay (nút "Chạy ngay" ở trang admin). Thiếu hoặc quá ngắn thì tắt hẳn /api/jobs
const MIN_KEY_LENGTH = 32;

function getJobTriggerKey() {
  const key = process.env.JOB_TRIGGER_KEY || '';
  return key.length >= MIN_KEY_LENGTH ? key : null;
}

// Render gói free ngủ khi vắng khách nên lịch trong tiến trình không đáng tin: ở đó đặt IN_APP_CRON=false,
// GitHub Actions gọi thay (.github/workflows/cron.yml). Bật cả hai nơi là chạy trùng
function isInAppCronEnabled() {
  return process.env.IN_APP_CRON !== 'false';
}

export { getJobTriggerKey, isInAppCronEnabled };
