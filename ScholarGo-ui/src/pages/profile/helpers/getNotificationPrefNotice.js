/** Trả về giá trị boolean hiện tại của một công tắc hồ sơ, rơi về defaultValue nếu hồ sơ chưa có cột. */
export function resolvePreferenceValue(profile, item) {
  const raw = profile?.[item.key];
  return typeof raw === 'boolean' ? raw : Boolean(item.defaultValue);
}

/** Lưu ý khi "Học bổng mới hợp hồ sơ" đang bật kênh nhưng quyền AI đã tắt: sẽ không có thông báo nào loại này (R1). */
export function getNotificationPrefNotice(channels, profile) {
  const profileOn = Boolean(channels?.profile) && channels.profile !== 'off';
  if (profileOn && !profile?.ai_consent) {
    return 'Đã tắt “Cho phép AI phân tích hồ sơ” nên tạm không có thông báo “Học bổng mới hợp hồ sơ”.';
  }
  return '';
}
