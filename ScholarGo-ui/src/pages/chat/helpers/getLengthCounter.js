import { CHAT_COUNTER_FROM, CHAT_MAX_LENGTH, CHAT_WARN_LENGTH } from '~/pages/chat/constants';
import { formatCount } from './formatCount';

/**
 * Bộ đếm ký tự của ô nhập: null khi còn xa giới hạn, ngược lại `{ level, label, note? }`.
 * `level`: 'count' → 'warn' (sắp hết chỗ) → 'full' (đã chạm giới hạn, `note` nói rõ phần dư không được nhận).
 */
export function getLengthCounter(length) {
  if (length < CHAT_COUNTER_FROM) return null;
  const max = formatCount(CHAT_MAX_LENGTH);
  const label = `${formatCount(length)}/${max}`;
  if (length >= CHAT_MAX_LENGTH) return { level: 'full', label, note: `Đã đủ ${max} ký tự, phần dư không được nhận.` };

  return { level: length >= CHAT_WARN_LENGTH ? 'warn' : 'count', label };
}
