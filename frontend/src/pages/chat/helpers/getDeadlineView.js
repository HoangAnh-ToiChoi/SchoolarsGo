import { DEADLINE_KIND_LABELS, DEADLINE_STATE_LABELS } from '~/pages/chat/constants';
import { formatDate } from '~/utils/format';

function toLine({ date, kind, appliesTo, note }) {
  const day = date ? formatDate(date) : note;
  const detail = [DEADLINE_KIND_LABELS[kind], appliesTo].filter(Boolean).join(', ');
  return detail ? `${day} (${detail})` : day;
}

/**
 * Hạn nộp trên thẻ nguồn: `{ label, lines, checkedText }`. Số liệu lấy thẳng từ dữ liệu, không qua model,
 * nên người dùng đối chiếu được với câu trả lời. null = nguồn không phải học bổng hoặc chatbot bản cũ không gửi.
 */
export function getDeadlineView(source) {
  const label = DEADLINE_STATE_LABELS[source?.deadlineState];
  if (!label) return null;

  return {
    label,
    lines: [...new Set((source.deadlines ?? []).map(toLine))],
    checkedText: source.checkedAt ? `Đã kiểm tra hạn ngày ${formatDate(source.checkedAt)}` : null,
  };
}
