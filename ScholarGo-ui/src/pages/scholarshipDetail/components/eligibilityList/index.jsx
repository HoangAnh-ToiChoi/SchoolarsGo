import { Link } from 'react-router-dom';
import { CheckIcon, ExclamationCircleIcon, QuestionMarkCircleIcon } from '@heroicons/react/20/solid';

import { TONE_CLASS } from '~/utils/palette';
import { ROUTES } from '~/utils/routes';
import { ELIGIBILITY_OVERALL } from '~/pages/scholarshipDetail/constants';
import { buildEligibilityRows, hasProfileGap, summarizeEligibility } from '~/pages/scholarshipDetail/helpers';

const ICON_BY_TONE = {
  open: { Icon: CheckIcon, cls: 'bg-open-bg text-open-fg' },
  urgent: { Icon: ExclamationCircleIcon, cls: 'bg-brand-50 text-brand-600' },
  neutral: { Icon: QuestionMarkCircleIcon, cls: 'bg-canvas text-fg-muted' },
};

// Kết quả xét điều kiện UI 2.0: tóm tắt "Bạn đạt X/Y điều kiện" + từng dòng kèm icon ✓/!/? (không chỉ dựa vào màu).
export default function EligibilityList({ result }) {
  const rows = buildEligibilityRows(result.checks);
  const showProfileLink = hasProfileGap(result.checks);
  const { met, total } = summarizeEligibility(result.checks);

  return (
    <>
      <div className="mt-1.5 flex flex-wrap items-center justify-between gap-2">
        {total > 0 && (
          <p className="text-ui font-semibold text-heading">
            Bạn đạt <span className="text-brand-600">{met}/{total}</span> điều kiện
          </p>
        )}
        <p className="text-label text-fg-muted">{ELIGIBILITY_OVERALL[result.overall]}</p>
      </div>

      <ul className="mt-4 flex flex-col gap-3">
        {rows.map((row) => {
          const iconMeta = ICON_BY_TONE[row.tone] ?? ICON_BY_TONE.neutral;
          const StatusIcon = iconMeta.Icon;
          return (
            <li key={row.criterion} className="flex items-start gap-3">
              <span
                aria-hidden="true"
                className={`mt-0.5 flex size-6 shrink-0 items-center justify-center rounded-pill ${iconMeta.cls}`}
              >
                <StatusIcon className="size-3.5" />
              </span>
              <div className="min-w-0 flex-1">
                <p className="text-ui font-semibold text-heading">{row.label}</p>
                <p className="break-words text-label text-fg-muted">{row.detail}</p>
              </div>
              {/* Không gộp bằng cn(): tailwind-merge coi text-label và text-open-fg cùng nhóm */}
              <span className={`inline-flex h-6 shrink-0 items-center rounded-pill px-2.5 text-label font-semibold ${TONE_CLASS[row.tone].box}`}>
                {row.statusLabel}
              </span>
            </li>
          );
        })}
      </ul>

      {showProfileLink && (
        <Link
          to={ROUTES.profile}
          className="mt-4 inline-flex rounded-control text-ui font-semibold text-brand-600 outline-none transition-colors hover:text-brand-700 hover:underline focus-visible:ring-2 focus-visible:ring-ring/40"
        >
          Bổ sung hồ sơ để xét đủ →
        </Link>
      )}
    </>
  );
}
