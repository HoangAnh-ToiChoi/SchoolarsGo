import { Link } from 'react-router-dom';

import { TONE_CLASS } from '~/utils/palette';
import { SCOPE_PILL } from '~/pages/landing/constants';

const CARD_CLASS = 'flex w-32 flex-col gap-1.5 rounded-tile border border-line bg-white p-3 text-left shadow-float md:w-36';

function CardBody({ card }) {
  return (
    <>
      <span className="flex items-center justify-between gap-1.5">
        <span className={`inline-flex h-5 shrink-0 items-center whitespace-nowrap rounded-full border px-1.5 text-micro font-semibold ${SCOPE_PILL[card.scope]}`}>
          {card.scopeLabel}
        </span>
        <span className="flex shrink-0 items-center gap-1 whitespace-nowrap text-micro font-semibold text-heading">
          <span aria-hidden="true" className={`size-1.5 shrink-0 rounded-full ${TONE_CLASS[card.tone].dot}`} />
          {card.deadlineText}
        </span>
      </span>
      <span className="line-clamp-2 text-label font-bold text-heading">{card.title}</span>
      {card.subtitle && <span className="truncate text-label-sm text-fg-muted">{card.subtitle}</span>}
    </>
  );
}

// Thẻ học bổng ở cảnh mở đầu (chuyển động do OrbitCard lo). Thẻ mẫu không bấm được.
export default function SceneCard({ card }) {
  if (!card.to) {
    return <div className={CARD_CLASS}><CardBody card={card} /></div>;
  }
  return (
    <Link
      to={card.to}
      aria-label={`${card.title}, ${card.deadlineText}`}
      className={`${CARD_CLASS} outline-none transition-shadow duration-200 hover:shadow-tile-hover focus-visible:ring-2 focus-visible:ring-ring/60`}
    >
      <CardBody card={card} />
    </Link>
  );
}
