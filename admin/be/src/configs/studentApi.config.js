// Gọi sang ScholarGo-api để chạy job ngay (nút "Chạy ngay"). Admin không tự chạy job: chạy hai nơi là nhắc hạn hai lần
function getStudentApiConfig() {
  const url = (process.env.STUDENT_API_URL || '').replace(/\/+$/, '');
  const key = process.env.JOB_TRIGGER_KEY || '';

  return { url, key, enabled: Boolean(url) && Boolean(key) };
}

export { getStudentApiConfig };
