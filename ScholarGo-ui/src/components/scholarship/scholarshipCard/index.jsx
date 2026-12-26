import { Link } from 'react-router-dom';

import { Badge } from '~/components/ui/badge';
import DeadlineBadge from '~/components/scholarship/deadlineBadge';
import SaveButton from '~/components/scholarship/saveButton';
import { cn } from '~/utils/cn';
import { COUNTRY_LABELS, COVERAGE_LABELS, DEGREE_LABELS, getScope, labelOf, scholarshipPath, SCOPE_LABELS } from '~/utils/scholarship';

// Thẻ học bổng UI 2.0: bo 20px, viền mảnh, bóng nhẹ.
// Hàng trên: nhãn loại (Du học mực đặc / Trong nước viền mực) + quốc gia + nút lưu tròn 36px.
// Giữa: tên học bổng (17/700) + tài trợ · bậc học · tổ chức.
// Đáy (kẻ #F3F4F6): trái là chip hạn nộp chấm màu, phải là "Xem chi tiết →" đỏ.
export default function ScholarshipCard({
  scholarship,
  to,
  footerLabel = 'Xem chi tiết',
  matchPercent = null,
  selected = false,
  topSlot = null,
  isSaved,
}) {
  const { id, title, provider, country, degree, coverage, deadline } = scholarship;
  const scope = getScope(scholarship);
  const countryLabel = labelOf(COUNTRY_LABELS, country);
  const coverageLabel = labelOf(COVERAGE_LABELS, coverage);
  const degreeLabel = labelOf(DEGREE_LABELS, degree);
  const metaLine = [coverageLabel, degreeLabel, provider].filter(Boolean).join(' · ');

  return (
    <div className="group relative flex w-full transition-transform duration-200 hover:-translate-y-0.5 motion-reduce:transform-none">
      <Link
        to={to ?? scholarshipPath(scholarship)}
        className={cn(
          'flex w-full flex-col overflow-hidden rounded-tile border bg-surface p-5 shadow-tile outline-none transition-[box-shadow,border-color] duration-200 group-hover:shadow-tile-hover focus-visible:ring-2 focus-visible:ring-ring/40',
          selected ? 'border-brand-600' : 'border-line group-hover:border-line-strong',
        )}
      >
        {/* Chừa chỗ cho nút lưu tròn 36px (và nút phụ topSlot như + So sánh ở trang Đã lưu) */}
        <div className={`flex flex-wrap items-center gap-2 ${topSlot ? 'pr-36' : 'pr-12'}`}>
          <Badge variant={scope === 'domestic' ? 'domestic' : 'abroad'}>{SCOPE_LABELS[scope]}</Badge>
          {countryLabel && (
            <span className="min-w-0 truncate text-label font-semibold text-fg-muted">{countryLabel}</span>
          )}
          {typeof matchPercent === 'number' && (
            <Badge variant="brand">{matchPercent}% hợp</Badge>
          )}
        </div>

        <div className="mt-3.5 min-w-0">
          <h2 className="break-words text-card-title text-heading transition-colors duration-150 group-hover:text-brand-600">
            {title}
          </h2>
          {metaLine && (
            <p className="mt-1.5 line-clamp-2 text-ui text-fg-muted">{metaLine}</p>
          )}
        </div>

        {/* Đẩy chân thẻ xuống đáy để các thẻ cùng hàng thẳng nhau */}
        <div className="min-h-5 flex-1" />

        <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-line-soft pt-3.5">
          <DeadlineBadge deadline={deadline} />
          <span className="inline-flex shrink-0 items-center gap-1 text-ui font-semibold text-brand-600 transition-colors duration-150 group-hover:text-brand-700">
            {footerLabel}
            <span aria-hidden="true" className="transition-transform duration-150 group-hover:translate-x-0.5 motion-reduce:transform-none">
              →
            </span>
          </span>
        </div>
      </Link>

      <div className="absolute right-5 top-5 z-10 flex items-center gap-1.5">
        {topSlot}
        <SaveButton scholarshipId={id} isSaved={isSaved} />
      </div>
    </div>
  );
}
