import { BASIC_LABEL, BASIC_REASON_LABEL } from '~/pages/chat/constants';

/** Nhãn câu trả lời chế độ cơ bản theo lý do; tin cũ (không lưu lý do) hoặc lý do lạ → nhãn chung. */
export function getBasicModeLabel(reason) {
  return Object.hasOwn(BASIC_REASON_LABEL, reason ?? '') ? BASIC_REASON_LABEL[reason] : BASIC_LABEL;
}
