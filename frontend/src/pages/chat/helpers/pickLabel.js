import { METRIC_MISSING } from '~/pages/chat/constants';

/**
 * Nhãn của một giá trị server gửi (mode, intent, rerank…), chỉ lấy khóa có trong bảng `labels`. Giá trị lạ, sai kiểu hoặc
 * trùng tên thuộc tính có sẵn của object ("constructor") → `fallback`: chuỗi của server không bao giờ được in nguyên văn.
 */
export function pickLabel(labels, key, fallback = METRIC_MISSING.unknown) {
  return typeof key === 'string' && Object.hasOwn(labels, key) ? labels[key] : fallback;
}
