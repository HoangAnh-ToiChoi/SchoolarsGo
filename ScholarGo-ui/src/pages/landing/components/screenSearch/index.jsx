import { MagnifyingGlassIcon } from '@heroicons/react/20/solid';

import LiftItem from '~/pages/landing/components/liftItem';
import LiftReveal from '~/pages/landing/components/liftReveal';
import ScreenText from '~/pages/landing/components/screenText';
import { SCATTER_SOURCES, SEARCH_DEMO } from '~/pages/landing/constants';
import { useSceneCards } from '~/pages/landing/hooks';
import { TONE_CLASS } from '~/utils/palette';

function ResultRow({ card, index }) {
  return (
    <LiftReveal as="li" after={4} step={index} className={`items-center gap-3 border-t border-line-soft py-2.5 first:border-t-0 ${index < 2 ? 'flex' : 'hidden sm:flex'}`}>
      <span aria-hidden="true" className="size-8 shrink-0 rounded-inner bg-canvas" />
      <span className="min-w-0 flex-1">
        <span className="block truncate text-ui font-bold text-heading">{card.title}</span>
        {card.subtitle && <span className="block truncate text-label text-fg-muted">{card.subtitle}</span>}
      </span>
      <span className="flex shrink-0 items-center gap-1.5 text-label font-semibold text-heading">
        <span aria-hidden="true" className={`size-1.5 rounded-pill ${TONE_CLASS[card.tone].dot}`} />
        {card.deadlineText}
      </span>
    </LiftReveal>
  );
}

// Màn 1: các nguồn rải rác (nét đứt) đổ về một ô tìm; kết quả là học bổng thật sắp hết hạn
export default function ScreenSearch() {
  const { status, cards } = useSceneCards();
  const rows = cards.slice(0, 4);

  return (
    <div className="mx-auto grid h-full max-w-2xl grid-cols-1 content-center items-center gap-5 px-5 py-4 pr-11 md:px-10 md:pr-14 lg:max-w-content lg:grid-cols-2 lg:gap-10 lg:px-8 lg:pr-14 lg:pb-16 xl:gap-12 xl:px-8">
      <div className="relative order-2 lg:order-1 lg:h-[min(66vh,540px)]">
        <ul aria-hidden="true" className="hidden lg:block">
          {SCATTER_SOURCES.map((source, index) => (
            <LiftItem
              key={source.label}
              as="li"
              order={index % 3}
              className="absolute rounded-pill border border-dashed border-line-strong bg-white px-3.5 py-1.5 text-label font-semibold text-fg-muted"
              style={{ left: `${source.x}%`, top: `${source.y}%` }}
            >
              {source.label}
            </LiftItem>
          ))}
        </ul>
        <LiftItem order={3} aria-hidden="true" className="pointer-events-none absolute inset-0 hidden lg:block">
          <svg className="h-full w-full text-brand-600/30" viewBox="0 0 100 100" preserveAspectRatio="none">
            {SCATTER_SOURCES.map((source) => (
              <path key={source.label} d={`M${source.x + 8},${source.y + 4} Q50,50 50,${source.y < 50 ? 30 : 72}`} fill="none" stroke="currentColor" strokeWidth="0.3" strokeDasharray="1 1.4" vectorEffect="non-scaling-stroke" />
            ))}
          </svg>
        </LiftItem>

        {/* framer-motion ghi đè transform nên căn giữa bằng flex ở lớp ngoài, không dùng translate */}
        <LiftItem order={4} className="relative flex lg:absolute lg:inset-0 lg:items-center lg:justify-center">
          <div className="mx-auto flex w-full max-w-md flex-col gap-3 rounded-panel border border-line bg-white p-4 shadow-tile">
          <div className="flex h-control items-center gap-2 rounded-input border-2 border-brand-600 px-3 text-ui text-heading">
            <MagnifyingGlassIcon className="size-4 text-fg-muted" aria-hidden="true" />
            {SEARCH_DEMO.query}
            <span aria-hidden="true" className="h-4 w-0.5 animate-pulse bg-brand-600 motion-reduce:animate-none" />
          </div>
          <ul className="flex flex-wrap gap-2" aria-label="Bộ lọc mẫu">
            {SEARCH_DEMO.filters.map((filter, index) => (
              <li key={filter} className={`h-chip items-center rounded-pill px-3 text-label font-semibold ${index < SEARCH_DEMO.activeFilters ? 'flex bg-brand-600 text-white' : 'hidden border border-line text-heading sm:flex'}`}>
                {filter}
              </li>
            ))}
          </ul>
          <ul aria-label="Kết quả mẫu" aria-busy={status === 'loading'}>
            {status === 'loading'
              ? [0, 1, 2, 3].map((key) => <li key={key} className="my-2 h-10 animate-pulse rounded-inner bg-canvas motion-reduce:animate-none" />)
              : rows.map((card, index) => <ResultRow key={card.id} card={card} index={index} />)}
          </ul>
          </div>
        </LiftItem>
      </div>

      <div className="order-1 lg:order-2">
        <ScreenText id="tim-hoc-bong" />
      </div>
    </div>
  );
}
