import { DEADLINE_KIND_LABELS, DEADLINE_STATE_LABELS, SCHOOL_DEADLINES_PASSED } from '~/pages/chat/constants';
import { formatDate } from '~/utils/format';

const isKind = (deadlines, kind) => deadlines.filter((entry) => entry.kind === kind);

function allPassed(entries, today) {
  return entries.length > 0 && entries.every(({ date }) => Boolean(date) && date < today);
}

function toLine({ date, kind, appliesTo, note }, today) {
  const day = date ? formatDate(date) : note;
  const detail = [DEADLINE_KIND_LABELS[kind], appliesTo, date && note].filter(Boolean).join(', ');
  const passed = date && date < today ? ', đã qua' : '';
  return `${day}${detail ? ` (${detail})` : ''}${passed}`;
}

/**
 * Hạn nộp trên thẻ nguồn: `{ label, lines, warning, checkedText }`. Số liệu lấy thẳng từ dữ liệu, không qua model,
 * nên người dùng đối chiếu được với câu trả lời. null = nguồn không phải học bổng hoặc chatbot bản cũ không gửi.
 * `today` ('yyyy-MM-dd'): thẻ lưu cùng tin nhắn, mở lại hội thoại cũ thì tình trạng "còn nhận" có thể đã hết đúng.
 */
export function getDeadlineView(source, today) {
  if (!DEADLINE_STATE_LABELS[source?.deadlineState]) return null;

  const deadlines = source.deadlines ?? [];
  const isOpen = source.deadlineState === 'open';
  const state = isOpen && allPassed(isKind(deadlines, 'scholarship'), today) ? 'closed' : source.deadlineState;

  return {
    label: DEADLINE_STATE_LABELS[state],
    lines: [...new Set(deadlines.map((entry) => toLine(entry, today)))],
    warning: state === 'open' && allPassed(isKind(deadlines, 'admission'), today) ? SCHOOL_DEADLINES_PASSED : null,
    checkedText: source.checkedAt ? `Đã kiểm tra hạn ngày ${formatDate(source.checkedAt)}` : null,
  };
}
