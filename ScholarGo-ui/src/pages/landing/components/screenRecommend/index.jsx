import LiftItem from '~/pages/landing/components/liftItem';
import MatchRing from '~/pages/landing/components/matchRing';
import ScreenText from '~/pages/landing/components/screenText';
import { DEMO_MATCHES, DEMO_PROFILE } from '~/pages/landing/constants';

function ProfileCard() {
  return (
    <div className="flex w-full flex-col gap-3 rounded-tile border border-line bg-white p-4 shadow-tile xl:w-60">
      <div className="flex items-center gap-3">
        <span aria-hidden="true" className="flex size-10 shrink-0 items-center justify-center rounded-pill bg-brand-50 font-extrabold text-brand-600">
          {DEMO_PROFILE.initial}
        </span>
        <span className="min-w-0">
          <span className="block text-ui font-bold text-heading">{DEMO_PROFILE.name}</span>
          <span className="block text-label text-fg-muted">{DEMO_PROFILE.meta}</span>
        </span>
      </div>
      <dl className="grid grid-cols-2 gap-x-4 gap-y-2 xl:grid-cols-1">
        {DEMO_PROFILE.rows.map((row) => (
          <div key={row.label} className="flex justify-between gap-2 border-t border-line-soft pt-2 text-label">
            <dt className="text-fg-muted">{row.label}</dt>
            <dd className="font-bold text-heading">{row.value}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}

// Màn 2: hồ sơ mẫu bên trái, AI trả về 3 học bổng kèm vòng % phù hợp và lý do (thẻ hiện lần lượt)
export default function ScreenRecommend() {
  return (
    <div className="mx-auto grid h-full max-w-2xl grid-cols-1 content-center items-center gap-5 px-5 pr-11 pb-4 pt-header md:px-10 md:pr-14 lg:max-w-content lg:grid-cols-2 lg:gap-10 lg:px-8 lg:pr-14 lg:pb-16 xl:gap-12 xl:px-8">
      <ScreenText id="goi-y-ai" />

      <div className="flex min-w-0 flex-col items-stretch gap-3 xl:flex-row xl:items-center xl:gap-6">
        <LiftItem order={3} className="hidden sm:block xl:shrink-0">
          <ProfileCard />
        </LiftItem>
        <LiftItem order={4} aria-hidden="true" className="hidden text-brand-600 xl:block">
          <svg width="48" height="20" viewBox="0 0 48 20" fill="none" stroke="currentColor" strokeWidth="2">
            <path d="M2 10h38" strokeDasharray="4 5" />
            <path d="m36 4 8 6-8 6" />
          </svg>
        </LiftItem>
        <ul className="flex min-w-0 flex-1 flex-col gap-3" aria-label="Học bổng AI gợi ý (minh họa)">
          {DEMO_MATCHES.map((match, index) => (
            <LiftItem key={match.title} as="li" order={5 + index} className={`flex items-center gap-3 rounded-tile border border-line bg-white p-3 shadow-tile ${index === 2 ? 'hidden sm:flex' : ''}`}>
              <MatchRing score={match.score} delay={index * 0.15} />
              <span className="min-w-0">
                <span className="block truncate text-ui font-bold text-heading">{match.title}</span>
                <span className="mt-1 inline-flex rounded-pill bg-brand-50 px-2.5 py-0.5 text-label font-semibold text-brand-600">{match.reason}</span>
              </span>
            </LiftItem>
          ))}
        </ul>
      </div>
    </div>
  );
}
