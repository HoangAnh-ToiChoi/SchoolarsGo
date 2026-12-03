import { Link } from 'react-router-dom';

import { TONE_CLASS } from '~/utils/palette';
import { ROUTES } from '~/utils/routes';
import { ELIGIBILITY_OVERALL } from '~/pages/scholarshipDetail/constants';
import { buildEligibilityRows, hasProfileGap } from '~/pages/scholarshipDetail/helpers';

// Kết quả xét điều kiện: câu kết luận, mỗi tiêu chí một dòng (Đạt / Thiếu / Chưa rõ), link bổ sung hồ sơ khi thiếu
export default function EligibilityList({ result }) {
  const rows = buildEligibilityRows(result.checks);
  const showProfileLink = hasProfileGap(result.checks);

  return (
    <>
      <p className="mt-1 text-label text-fg-muted">{ELIGIBILITY_OVERALL[result.overall]}</p>
      <ul className="mt-3 flex flex-col gap-3">
        {rows.map((row) => (
          <li key={row.criterion} className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <p className="text-sm font-semibold text-heading">{row.label}</p>
              <p className="break-words text-label text-fg-muted">{row.detail}</p>
            </div>
            {/* Không gộp bằng cn(): tailwind-merge coi text-label (cỡ chữ tự đặt) và text-open-fg (màu) là cùng nhóm nên bỏ cỡ chữ */}
            <span className={`inline-flex h-6 shrink-0 items-center rounded-control px-2 text-label font-semibold ${TONE_CLASS[row.tone].box}`}>
              {row.statusLabel}
            </span>
          </li>
        ))}
      </ul>
      {showProfileLink && (
        <Link
          to={ROUTES.profile}
          className="mt-4 inline-flex rounded-control text-label font-semibold text-brand-600 outline-none hover:text-brand-700 hover:underline focus-visible:ring-2 focus-visible:ring-brand-600/40"
        >
          Bổ sung hồ sơ để xét đủ
        </Link>
      )}
    </>
  );
}
