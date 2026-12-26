import ExternalLink from '~/components/common/externalLink';
import { splitAnswerText } from '~/pages/chat/helpers';

const CITATION_CLASS =
  'rounded-control font-semibold text-brand-600 underline-offset-2 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40';

const LINK_CLASS =
  'rounded-control text-brand-600 underline underline-offset-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40';

function TextPart({ part, onCite }) {
  if (part.href) return <ExternalLink href={part.href} className={LINK_CLASS}>{part.text}</ExternalLink>;
  if (part.source) {
    return (
      <button type="button" className={CITATION_CLASS} aria-label={`Xem nguồn ${part.source}`} onClick={() => onCite(part.source)}>
        {part.text}
      </button>
    );
  }
  return part.bold ? <strong>{part.text}</strong> : <span>{part.text}</span>;
}

// Chữ trả lời dạng text thuần (giữ xuống dòng), chỉ hiểu **đậm**, số nguồn [n] và link của trang nguồn; không render
// HTML từ dữ liệu. relative: chữ sr-only của link ngoài là absolute, không có khung chứa thì đẩy trang tràn ngang
export default function MessageText({ text, sources, onCite }) {
  return (
    <p className="relative whitespace-pre-wrap break-words text-ui">
      {splitAnswerText(text, sources).map((part, i) => (
        <TextPart key={i} part={part} onCite={onCite} />
      ))}
    </p>
  );
}
