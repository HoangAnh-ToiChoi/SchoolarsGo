import { TONE_CLASS } from '~/utils/palette';
import { getDeadlineLabel } from '~/utils/scholarship';

// Chip hạn nộp UI 2.0: nền trắng, viền mảnh, cao 32px bo tròn, chấm tròn 8px theo độ gấp + chữ (không tô nền đỏ)
export default function DeadlineBadge({ deadline }) {
  const { tone, short, badge } = getDeadlineLabel(deadline);
  const dotClass = TONE_CLASS[tone]?.dot ?? TONE_CLASS.neutral.dot;
  const label = short ? short.charAt(0).toUpperCase() + short.slice(1) : badge;

  return (
    <span
      title={badge}
      className="inline-flex h-chip max-w-full items-center gap-2 rounded-pill border border-line bg-surface px-3 text-chip font-semibold text-heading"
    >
      <span className={`size-2 shrink-0 rounded-full ${dotClass}`} aria-hidden="true" />
      <span className="truncate">{label}</span>
    </span>
  );
}
