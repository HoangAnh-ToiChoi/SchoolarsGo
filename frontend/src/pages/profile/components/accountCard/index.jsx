import { useAccount } from '~/hooks/useAuth';
import { Card } from '~/components/ui/card';
import { Skeleton } from '~/components/ui/skeleton';
import LoadNotice from '~/pages/profile/components/loadNotice';
import { formatDate } from '~/utils/format';
import { isQueryOffline } from '~/utils/queryStatus';

export default function AccountCard() {
  const { data: account, isLoading, isError, fetchStatus, refetch } = useAccount();
  const isOffline = isQueryOffline({ isLoading, isError, fetchStatus }, Boolean(account));

  if (isLoading) {
    return (
      <Card role="status" className="space-y-4 p-6 sm:p-8">
        <span className="sr-only">Đang tải thông tin tài khoản</span>
        <Skeleton className="h-6 w-40" />
        <div className="grid gap-4 pt-2 sm:grid-cols-3">
          <Skeleton className="h-10 w-full rounded-control" />
          <Skeleton className="h-10 w-full rounded-control" />
          <Skeleton className="h-10 w-full rounded-control" />
        </div>
      </Card>
    );
  }

  if (isOffline || isError) {
    return (
      <LoadNotice
        isOffline={isOffline}
        errorText="Không tải được thông tin tài khoản."
        onRetry={refetch}
        className="sm:p-8"
      />
    );
  }

  return (
    <section className="rounded-tile border border-line bg-surface p-6 shadow-tile sm:p-8">
      <h2 className="mb-4 border-b border-line-soft pb-3 text-card-title text-heading">
        Thông tin tài khoản
      </h2>
      <dl className="grid gap-4 sm:grid-cols-3">
        <div className="min-w-0">
          <dt className="text-label text-fg-muted">Email</dt>
          <dd className="mt-1 truncate text-ui font-medium text-fg">
            {account?.email || 'Chưa cập nhật'}
          </dd>
        </div>
        <div className="min-w-0">
          <dt className="text-label text-fg-muted">Số điện thoại</dt>
          <dd className="mt-1 truncate text-ui font-medium text-fg">
            {account?.phone || 'Chưa cập nhật'}
          </dd>
        </div>
        <div className="min-w-0">
          <dt className="text-label text-fg-muted">Ngày sinh</dt>
          <dd className="mt-1 truncate text-ui font-medium text-fg">
            {account?.date_of_birth ? formatDate(account.date_of_birth) : 'Chưa cập nhật'}
          </dd>
        </div>
      </dl>
    </section>
  );
}
