import { CLEARABLE_FIELDS } from '~/pages/profile/constants';

// Dữ liệu gửi PUT /profile: ô có thể xóa (CLEARABLE_FIELDS) bị xóa gửi null thay vì chuỗi rỗng
export function toProfilePayload(form) {
  const entries = Object.entries(form).map(([key, value]) => {
    const cleared = value === '' && CLEARABLE_FIELDS.includes(key);
    return [key, cleared ? null : value];
  });

  return Object.fromEntries(entries);
}
