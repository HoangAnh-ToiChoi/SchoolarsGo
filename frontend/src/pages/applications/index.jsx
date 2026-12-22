import { useState } from 'react';
import { Link } from 'react-router-dom';
import { DocumentTextIcon, SignalSlashIcon } from '@heroicons/react/20/solid';

import PageHeader from '~/components/common/pageHeader';
import Reveal from '~/components/common/reveal';
import SlowLoading from '~/components/common/slowLoading';
import { Button } from '~/components/ui/button';
import { useApplications } from '~/hooks/useApplication';
import { useSlowLoading } from '~/hooks/useSlowLoading';
import { MAX_LIMIT } from '~/utils/constants';
import { ROUTES } from '~/utils/routes';
import { sortByDeadline } from '~/utils/scholarship';
import ApplicationRow from '~/pages/applications/components/applicationRow';
import ApplicationRowSkeleton from '~/pages/applications/components/applicationRowSkeleton';
import { STAGES } from '~/pages/applications/constants';
import { inStage } from '~/pages/applications/helpers';

// Trang Đơn ứng tuyển UI 2.0 (Khuôn C): tab trạng thái kèm số đếm (chip mực), bảng 4 cột desktop / thẻ gọn mobile,
// đủ 5 trạng thái (loading, offline, error, empty, data).
export default function ApplicationsPage() {
  const [stageValue, setStageValue] = useState('all');
  const { data, isLoading, isError, fetchStatus, refetch } = useApplications({ limit: MAX_LIMIT });
  const isSlow = useSlowLoading(isLoading);

  const all = (data?.items ?? []).filter((app) => app.scholarship);
  const submittedCount = all.filter((app) => app.status !== 'draft').length;
  const drafts = sortByDeadline(all.filter((app) => app.status === 'draft'), (app) => app.scholarship.deadline);
  const ordered = [...drafts, ...all.filter((app) => app.status !== 'draft')];
  const stage = STAGES.find((s) => s.value === stageValue);
  const visible = ordered.filter((app) => inStage(stage, app));
  const isOffline = !isLoading && !isError && fetchStatus === 'paused' && all.length === 0;

  const description = isLoading
    ? 'Đang tải danh sách đơn ứng tuyển…'
    : `${all.length} đơn · ${submittedCount} đã nộp`;

  return (
    <section className="flex min-w-0 flex-col gap-5" aria-labelledby="applications-title">
      <PageHeader title={<span id="applications-title">Đơn ứng tuyển</span>} description={description} />

      <div className="flex items-center gap-2 overflow-x-auto pb-1 sm:flex-wrap sm:overflow-visible sm:pb-0" role="tablist" aria-label="Lọc theo trạng thái đơn">
        {STAGES.map((s) => {
          const active = stageValue === s.value;
          const count = all.filter((app) => inStage(s, app)).length;
          return (
            <button
              key={s.value}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setStageValue(s.value)}
              className={`inline-flex h-control shrink-0 items-center gap-1.5 rounded-pill border px-4 text-chip font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40 sm:h-chip sm:px-3.5 ${
                active
                  ? 'border-heading bg-heading text-white'
                  : 'border-line bg-surface text-heading hover:border-line-strong'
              }`}
            >
              <span>{s.label}</span>
              {!isLoading && (
                <span className={active ? 'text-white/75' : 'text-fg-muted'}>{count}</span>
              )}
            </button>
          );
        })}
      </div>

      {isSlow && <SlowLoading />}

      {isOffline && (
        <div role="status" className="flex flex-col items-center rounded-tile border border-dashed border-line bg-surface p-10 text-center shadow-tile">
          <SignalSlashIcon className="size-7 text-fg-muted" aria-hidden="true" />
          <p className="mt-3 text-block-title text-heading">Đang chờ kết nối mạng</p>
          <p className="mt-1 text-ui text-fg-muted">Danh sách đơn ứng tuyển sẽ tải lại khi có mạng.</p>
          <Button type="button" variant="outline" onClick={() => refetch()} className="mt-4">
            Thử lại
          </Button>
        </div>
      )}

      {isError && (
        <div role="alert" className="rounded-tile border border-line bg-surface p-10 text-center shadow-tile">
          <p className="text-block-title text-heading">Không tải được đơn ứng tuyển</p>
          <Button type="button" variant="outline" onClick={() => refetch()} className="mt-4">
            Thử lại
          </Button>
        </div>
      )}

      {!isLoading && !isError && !isOffline && visible.length === 0 && (
        <Reveal key={`empty-${stageValue}`}>
          <div className="flex flex-col items-center rounded-tile border border-dashed border-line bg-surface px-6 py-12 text-center shadow-tile">
            <span className="flex size-12 items-center justify-center rounded-pill bg-brand-50 text-brand-600">
              <DocumentTextIcon className="size-6" aria-hidden="true" />
            </span>
            <p className="mt-4 text-block-title text-heading">
              {all.length === 0 ? 'Chưa có đơn ứng tuyển nào' : 'Không có đơn nào ở mục này'}
            </p>
            <p className="mt-1 max-w-sm text-ui text-fg-muted">
              {all.length === 0
                ? 'Mở một học bổng và bấm "Bắt đầu ứng tuyển" để tạo đơn kèm danh sách giấy tờ cần chuẩn bị.'
                : 'Chọn trạng thái khác để xem các đơn còn lại.'}
            </p>
            {all.length === 0 && (
              <Button asChild className="mt-5">
                <Link to={ROUTES.home}>Tìm học bổng</Link>
              </Button>
            )}
          </div>
        </Reveal>
      )}

      {(isLoading || visible.length > 0) && !isError && !isOffline && (
        <div
          key={isLoading ? 'loading' : stageValue}
          className={`overflow-hidden rounded-tile border border-line bg-surface shadow-tile${isLoading ? '' : ' motion-safe:animate-page-in'}`}
        >
          <div className="hidden items-center gap-6 border-b border-line bg-canvas px-5 py-3 text-label font-semibold uppercase tracking-wide text-fg-muted md:flex">
            <span className="flex-1">Học bổng</span>
            <span className="w-44 shrink-0">Giấy tờ</span>
            <span className="w-32 shrink-0">Trạng thái</span>
            <span className="w-36 shrink-0 text-right">Hạn nộp</span>
          </div>
          <ul className="divide-y divide-line-soft">
            {isLoading
              ? Array.from({ length: 4 }, (_, i) => <ApplicationRowSkeleton key={i} />)
              : visible.map((app) => <ApplicationRow key={app.id} application={app} />)}
          </ul>
        </div>
      )}
    </section>
  );
}
