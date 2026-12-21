import { useMemo } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useDispatch, useSelector } from 'react-redux';
import { SignalSlashIcon, TrashIcon } from '@heroicons/react/20/solid';

import BackLink from '~/components/common/backLink';
import PageHeader from '~/components/common/pageHeader';
import { Button } from '~/components/ui/button';
import { Skeleton } from '~/components/ui/skeleton';
import { useScholarship } from '~/hooks/useScholarship';
import CompareTable from '~/pages/compare/components/compareTable';
import { findBestCompareIndices } from '~/pages/compare/helpers';
import { compareCleared, compareRemoved, selectCompareItems } from '~/store/slices/comparisonSlice';
import { ROUTES } from '~/utils/routes';

function useComparedScholarships(ids) {
  const q1 = useScholarship(ids[0]);
  const q2 = useScholarship(ids[1]);
  const q3 = useScholarship(ids[2]);
  return [q1, q2, q3].slice(0, ids.length);
}

// Trang So sánh học bổng UI 2.0 (Khuôn B): tối đa 3 cột, tô hồng ô tốt nhất từng tiêu chí.
export default function ComparisonPage() {
  const dispatch = useDispatch();
  const [params, setParams] = useSearchParams();
  const storeItems = useSelector(selectCompareItems);

  const paramIds = (params.get('ids') || '').split(',').filter(Boolean).slice(0, 3);
  const ids = paramIds.length > 0 ? paramIds : storeItems.map((item) => item.id).slice(0, 3);
  const queries = useComparedScholarships(ids);

  const isLoading = queries.some((q) => q.isLoading);
  const isError = queries.some((q) => q.isError);
  const isOffline = !isLoading && !isError && queries.some((q) => q.fetchStatus === 'paused') && ids.length >= 2;
  const scholarships = useMemo(() => queries.map((q) => q.data).filter(Boolean), [queries]);
  const today = useMemo(() => new Date(), []);
  const bestByRow = useMemo(() => findBestCompareIndices(scholarships, today), [scholarships, today]);

  const handleRemove = (id) => {
    dispatch(compareRemoved(id));
    const remaining = ids.filter((itemId) => String(itemId) !== String(id));
    if (remaining.length > 0) setParams({ ids: remaining.join(',') }, { replace: true });
    else setParams({}, { replace: true });
  };

  const handleClearAll = () => {
    dispatch(compareCleared());
    setParams({}, { replace: true });
  };

  if (isLoading) {
    return (
      <section className="flex flex-col gap-5" role="status">
        <span className="sr-only">Đang tải bảng so sánh học bổng…</span>
        <Skeleton className="h-8 w-56" />
        <Skeleton className="h-96 w-full rounded-tile" />
      </section>
    );
  }

  if (isError && scholarships.length < 2) {
    return (
      <section className="rounded-tile border border-line bg-surface p-10 text-center shadow-tile" role="alert">
        <p className="text-block-title text-heading">Không tải được dữ liệu so sánh</p>
        <p className="mt-1 text-ui text-fg-muted">Vui lòng kiểm tra kết nối và thử lại.</p>
        <Button type="button" variant="outline" onClick={() => queries.forEach((q) => q.refetch())} className="mt-4">
          Thử lại
        </Button>
      </section>
    );
  }

  if (isOffline && scholarships.length < 2) {
    return (
      <section className="flex flex-col items-center rounded-tile border border-dashed border-line bg-surface p-10 text-center shadow-tile" role="status">
        <SignalSlashIcon className="size-7 text-fg-muted" aria-hidden="true" />
        <p className="mt-3 text-block-title text-heading">Đang chờ kết nối mạng</p>
        <p className="mt-1 text-ui text-fg-muted">Bảng so sánh sẽ tự tải lại khi có mạng trở lại.</p>
        <Button type="button" variant="outline" onClick={() => queries.forEach((q) => q.refetch())} className="mt-4">
          Thử lại
        </Button>
      </section>
    );
  }

  if (scholarships.length < 2) {
    return (
      <section className="flex flex-col gap-5">
        <BackLink to={ROUTES.home}>Khám phá</BackLink>
        <div className="rounded-tile border border-dashed border-line bg-surface p-10 text-center shadow-tile">
          <h1 className="text-page-title text-heading">So sánh học bổng</h1>
          <p className="mt-2 text-ui text-fg-muted">
            Chọn từ 2 đến 3 học bổng bằng nút &ldquo;So sánh&rdquo; để đối chiếu hạn nộp, giá trị và điều kiện đầu vào.
          </p>
          <Button asChild className="mt-5">
            <Link to={ROUTES.home}>Chọn học bổng</Link>
          </Button>
        </div>
      </section>
    );
  }

  return (
    <section className="flex min-w-0 flex-col gap-5" aria-labelledby="compare-title">
      <BackLink to={ROUTES.home}>Khám phá</BackLink>

      <PageHeader
        title={<span id="compare-title">So sánh học bổng</span>}
        description={`Đang đối chiếu ${scholarships.length} học bổng · Ô nổi bật màu hồng thể hiện tiêu chí lợi thế hơn.`}
        actions={
          <Button type="button" variant="outline" onClick={handleClearAll} className="gap-1.5 px-4">
            <TrashIcon aria-hidden="true" />
            Xóa tất cả
          </Button>
        }
      />

      <CompareTable scholarships={scholarships} bestByRow={bestByRow} onRemove={handleRemove} />
    </section>
  );
}
