/** Trả về giá trị boolean hiện tại của một công tắc cài đặt thông báo, rơi về defaultValue nếu hồ sơ chưa có cột. */
export function resolvePreferenceValue(profile, item) {
  const raw = profile?.[item.key];
  return typeof raw === 'boolean' ? raw : Boolean(item.defaultValue);
}

/** Xác định lưu ý ngữ cảnh khi người dùng bật thông báo mức 2 nhưng chưa cấp quyền gửi hồ sơ cho AI (R1). */
export function getNotificationPrefNotice(profile = {}) {
  const matchAlerts = Boolean(profile?.match_alerts);
  const aiConsent = Boolean(profile?.ai_consent);

  if (matchAlerts && !aiConsent) {
    return 'Cần bật “Cho phép AI phân tích hồ sơ” để hệ thống chấm và gửi thông báo học bổng mới theo hồ sơ.';
  }
  return '';
}
