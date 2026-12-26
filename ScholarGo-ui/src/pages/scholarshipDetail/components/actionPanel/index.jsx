import { Link } from 'react-router-dom';
import { ArrowTopRightOnSquareIcon, SparklesIcon } from '@heroicons/react/20/solid';

import ExternalLink from '~/components/common/externalLink';
import DeadlineBadge from '~/components/scholarship/deadlineBadge';
import { Button } from '~/components/ui/button';
import { getPrimaryLink } from '~/pages/scholarshipDetail/helpers';
import { useCreateApplicationAction } from '~/pages/scholarshipDetail/hooks';
import { formatCurrency, formatDate } from '~/utils/format';
import { ROUTES } from '~/utils/routes';
import { COVERAGE_LABELS, labelOf } from '~/utils/scholarship';

// Cột hành động dính bên phải theo UI 2.0: hạn nộp, giá trị, 1 nút đỏ duy nhất "Bắt đầu ứng tuyển"
// và thẻ phụ "Chưa chắc mình hợp? — Hỏi AI về học bổng này".
export default function ActionPanel({ scholarship }) {
  const { primary } = getPrimaryLink(scholarship);
  const { handleCreateApplication, isPending } = useCreateApplicationAction(scholarship?.id);

  const deadlineText = scholarship?.deadline ? formatDate(scholarship.deadline) : 'Chưa công bố';
  const amountText = scholarship?.amount ? formatCurrency(scholarship.amount, scholarship.currency) : null;
  const coverageText = labelOf(COVERAGE_LABELS, scholarship?.coverage);
  const valueText = amountText || coverageText || 'Theo công bố của nhà tài trợ';
  // Mở hội thoại mới gắn học bổng này làm bộ lọc mặc định của trợ lý
  const chatPath = scholarship?.id ? ROUTES.chatAboutScholarship(scholarship.id) : ROUTES.chat;

  return (
    <div className="flex flex-col gap-4">
      <section
        aria-label="Nộp hồ sơ"
        className="rounded-tile border border-line bg-surface p-5 shadow-tile"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <p className="text-label font-semibold uppercase tracking-wide text-fg-muted">Hạn nộp</p>
            <p className="mt-0.5 text-card-title text-heading">{deadlineText}</p>
          </div>
          <DeadlineBadge deadline={scholarship?.deadline} />
        </div>

        <dl className="mt-4 border-t border-line-soft pt-4 text-ui">
          <div className="flex items-baseline justify-between gap-3">
            <dt className="text-fg-muted">Giá trị</dt>
            <dd className="text-right font-semibold text-heading">{valueText}</dd>
          </div>
        </dl>

        <Button
          type="button"
          onClick={handleCreateApplication}
          loading={isPending}
          className="mt-5 w-full"
        >
          {isPending ? 'Đang tạo đơn…' : 'Bắt đầu ứng tuyển'}
        </Button>
        <p className="mt-2 text-center text-label text-fg-muted">
          Tạo đơn để theo dõi giấy tờ và nhận nhắc hạn.
        </p>

        {primary?.isExternal && primary?.href && (
          <Button asChild variant="outline" className="mt-3 w-full">
            <ExternalLink href={primary.href}>
              {primary.label}
              <ArrowTopRightOnSquareIcon aria-hidden="true" />
            </ExternalLink>
          </Button>
        )}
      </section>

      <section
        aria-label="Hỏi AI về học bổng"
        className="rounded-tile border border-line bg-surface p-5 shadow-tile"
      >
        <div className="flex items-start gap-2.5">
          <span className="flex size-9 shrink-0 items-center justify-center rounded-pill bg-canvas text-heading">
            <SparklesIcon className="size-4" aria-hidden="true" />
          </span>
          <div className="min-w-0">
            <p className="text-block-title text-heading">Chưa chắc mình hợp?</p>
            <p className="mt-0.5 text-label text-fg-muted">Hỏi AI đánh giá nhanh cơ hội và giấy tờ cho học bổng này.</p>
          </div>
        </div>
        <Button asChild variant="outline" className="mt-4 w-full">
          <Link to={chatPath}>Hỏi AI</Link>
        </Button>
      </section>
    </div>
  );
}
