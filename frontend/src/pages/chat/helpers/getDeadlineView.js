import { DEADLINE_KIND_LABELS, DEADLINE_STATE_LABELS, NEXT_ROUND_UNKNOWN, SCHOOL_DEADLINES_PASSED } from '~/pages/chat/constants';
import { formatDate } from '~/utils/format';

const isKind = (deadlines, kind) => deadlines.filter((entry) => entry.kind === kind);

function allPassed(entries, today) {
  return entries.length > 0 && entries.every(({ date }) => Boolean(date) && date < today);
}

// Tình trạng "còn mở" lưu lúc trả lời, tính lại theo hôm nay. Đã qua mọi mốc có ngày mà còn đợt chưa rõ ngày (hoặc mốc
// backend không gửi vì quá nhiều) thì không kết luận được là còn nhận hay đã đóng
function getOpenLabel(entries, hiddenCount, today) {
  const dated = entries.filter(({ date }) => date);
  if (!allPassed(dated, today)) return DEADLINE_STATE_LABELS.open;
  return hiddenCount > 0 || dated.length < entries.length ? NEXT_ROUND_UNKNOWN : DEADLINE_STATE_LABELS.closed;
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
 * `today` ('yyyy-MM-dd', giờ VN): thẻ lưu cùng tin nhắn, mở lại hội thoại cũ thì tình trạng "còn nhận" có thể đã hết đúng.
 */
export function getDeadlineView(source, today) {
  if (!DEADLINE_STATE_LABELS[source?.deadlineState]) return null;

  const deadlines = source.deadlines ?? [];
  const hiddenCount = source.hiddenDeadlines ?? 0;
  const isOpen = source.deadlineState === 'open';
  const label = isOpen ? getOpenLabel(isKind(deadlines, 'scholarship'), hiddenCount, today) : DEADLINE_STATE_LABELS[source.deadlineState];
  const lines = deadlines.map((entry) => toLine(entry, today));
  if (hiddenCount > 0) lines.push(`Còn ${hiddenCount} mốc khác, xem trang chính thức`);

  return {
    label,
    lines: [...new Set(lines)],
    warning: label === DEADLINE_STATE_LABELS.open && allPassed(isKind(deadlines, 'admission'), today) ? SCHOOL_DEADLINES_PASSED : null,
    checkedText: source.checkedAt ? `Đã kiểm tra hạn ngày ${formatDate(source.checkedAt)}` : null,
  };
}
