import BackLink from '~/components/common/backLink';
import ExternalLink from '~/components/common/externalLink';
import DeadlineBadge from '~/components/scholarship/deadlineBadge';
import SaveButton from '~/components/scholarship/saveButton';
import { Badge } from '~/components/ui/badge';
import CompareToggleButton from '~/pages/scholarshipDetail/components/compareToggleButton';
import { SCOPE_VARIANT } from '~/pages/scholarshipDetail/constants';
import { buildHeaderTiles, getPrimaryLink } from '~/pages/scholarshipDetail/helpers';
import { cn } from '~/utils/cn';
import { formatDate } from '~/utils/format';
import { ROUTES } from '~/utils/routes';
import { COUNTRY_LABELS, COVERAGE_LABELS, DEGREE_LABELS, getScope, labelOf, SCOPE_LABELS } from '~/utils/scholarship';

// Đầu trang chi tiết học bổng theo UI 2.0: nền sạch, nhãn loại + quốc gia + hạn nộp,
// tiêu đề lớn, nhà tài trợ/nguồn, nút Lưu & + So sánh và 4 ô tóm tắt thông tin.
export default function DetailHeader({ scholarship }) {
  const { title, provider, country, degree, coverage, deadline, updated_at: updatedAt, source } = scholarship || {};
  const scope = getScope(scholarship || {});
  const tiles = buildHeaderTiles(scholarship);
  const { sourceUrl, showSourceLink } = getPrimaryLink(scholarship);

  const countryLabel = labelOf(COUNTRY_LABELS, country);
  const degreeLabel = labelOf(DEGREE_LABELS, degree);
  const coverageLabel = labelOf(COVERAGE_LABELS, coverage);
  const updatedText = updatedAt ? formatDate(updatedAt) : null;

  return (
    <section
      className="rounded-tile border border-line bg-surface p-5 shadow-tile sm:p-6"
      aria-labelledby="scholarship-title"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <BackLink to={ROUTES.home}>Khám phá</BackLink>
        <div className="hidden items-center gap-2 sm:flex">
          <SaveButton scholarshipId={scholarship?.id} withLabel />
          <CompareToggleButton scholarship={scholarship} />
        </div>
      </div>

      <div className="mt-4 flex flex-wrap items-center gap-2">
        <Badge variant={SCOPE_VARIANT[scope] || 'abroad'}>{SCOPE_LABELS[scope]}</Badge>
        {countryLabel && <Badge variant="neutral">{countryLabel}</Badge>}
        {coverageLabel && <Badge variant="neutral">{coverageLabel}</Badge>}
        {degreeLabel && <Badge variant="neutral">{degreeLabel}</Badge>}
        <DeadlineBadge deadline={deadline} />
      </div>

      <h1 id="scholarship-title" className="mt-3.5 break-words text-page-title text-heading sm:text-hero-title">
        {title}
      </h1>

      {(provider || updatedText || source || showSourceLink) && (
        <p className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1 text-ui text-fg-muted">
          {provider && <span className="font-medium text-fg-secondary">{provider}</span>}
          {provider && (updatedText || source || showSourceLink) && <span aria-hidden="true">·</span>}
          {updatedText && <span>Cập nhật {updatedText}</span>}
          {updatedText && (source || showSourceLink) && <span aria-hidden="true">·</span>}
          {source && <span>Nguồn: {source}</span>}
          {showSourceLink && (
            <ExternalLink
              href={sourceUrl}
              className="rounded-control font-semibold text-brand-600 transition-colors hover:text-brand-700 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40"
            >
              Xem trang gốc
            </ExternalLink>
          )}
        </p>
      )}

      <div className="mt-4 flex flex-wrap gap-2 sm:hidden">
        <SaveButton scholarshipId={scholarship?.id} withLabel className="flex-1" />
        <CompareToggleButton scholarship={scholarship} className="flex-1" />
      </div>

      <dl className="mt-5 grid grid-cols-[repeat(auto-fit,minmax(min(160px,100%),1fr))] gap-3">
        {tiles.map((tile) => (
          <div key={tile.label} className="min-w-0 rounded-inner border border-line-soft bg-canvas px-4 py-3">
            <dt className="text-label font-semibold text-fg-muted">{tile.label}</dt>
            <dd className={`text-block-title ${cn('mt-1 truncate text-heading', tile.valueClass)}`} title={tile.value}>
              {tile.value}
            </dd>
            {tile.note && (
              <dd className="mt-0.5 truncate text-label text-fg-muted" title={tile.note}>
                {tile.note}
              </dd>
            )}
          </div>
        ))}
      </dl>
    </section>
  );
}
