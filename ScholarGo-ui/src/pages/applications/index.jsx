import { useState } from 'react';
import { DocumentTextIcon } from '@heroicons/react/20/solid';

import EmptyState from '~/components/common/emptyState';
import FilterChip from '~/components/common/filterChip';
import PageHeader from '~/components/common/pageHeader';
import SlowLoading from '~/components/common/slowLoading';
import StateNotice from '~/components/common/stateNotice';
import { useApplications } from '~/hooks/useApplication';
import { useSlowLoading } from '~/hooks/useSlowLoading';
import { MAX_LIMIT } from '~/utils/constants';
import { isQueryOffline } from '~/utils/queryStatus';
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
  const isOffline = isQueryOffline({ isLoading, isError, fetchStatus }, all.length > 0);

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
            <FilterChip key={s.value} asTab active={active} onClick={() => setStageValue(s.value)} className="gap-1.5">
              <span>{s.label}</span>
              {!isLoading && (
                <span className={active ? 'text-white/75' : 'text-fg-muted'}>{count}</span>
              )}
            </FilterChip>
          );
        })}
      </div>

      {isSlow && <SlowLoading />}

      {isOffline && (
        <StateNotice tone="offline" description="Danh sách đơn ứng tuyển sẽ tải lại khi có mạng." onRetry={refetch} />
      )}

      {isError && (
        <StateNotice tone="error" title="Không tải được đơn ứng tuyển" onRetry={refetch} />
      )}

      {!isLoading && !isError && !isOffline && visible.length === 0 && (
        <EmptyState
          key={`empty-${stageValue}`}
          icon={DocumentTextIcon}
          title={all.length === 0 ? 'Chưa có đơn ứng tuyển nào' : 'Không có đơn nào ở mục này'}
          description={
            all.length === 0
              ? 'Mở một học bổng và bấm "Bắt đầu ứng tuyển" để tạo đơn kèm danh sách giấy tờ cần chuẩn bị.'
              : 'Chọn trạng thái khác để xem các đơn còn lại.'
          }
          showBrowse={all.length === 0}
        />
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
