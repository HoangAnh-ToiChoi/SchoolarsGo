import { STEP_FALLBACK_LABEL, STEP_LABEL } from '~/pages/chat/constants';

/** Nhãn tiến trình của lượt đang chạy: vị trí hàng đợi trước, rồi tới bước hiện tại. */
export function getTurnProgressLabel(draft) {
  if (draft?.queuePosition) return `Đang chờ lượt — bạn đứng thứ ${draft.queuePosition} trong hàng đợi`;
  return STEP_LABEL[draft?.step] ?? STEP_FALLBACK_LABEL;
}
