import { ExclamationCircleIcon, SignalSlashIcon } from '@heroicons/react/24/outline';

import { useAccount } from '~/hooks/useAuth';
import { Card } from '~/components/ui/card';
import { Button } from '~/components/ui/button';
import { Skeleton } from '~/components/ui/skeleton';
import { formatDate } from '~/utils/format';

export default function AccountCard() {
  const { data: account, isLoading, isError, fetchStatus, refetch } = useAccount();
  const isOffline = !isLoading && !isError && fetchStatus === 'paused' && !account;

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

  if (isOffline) {
    return (
      <Card role="status" className="flex flex-col items-center p-6 text-center sm:p-8">
        <SignalSlashIcon className="size-8 text-fg-muted" aria-hidden="true" />
        <p className="mt-2 text-ui font-semibold text-heading">Đang chờ kết nối mạng.</p>
        <Button type="button" variant="outline" size="sm" onClick={() => refetch()} className="mt-3">
          Thử lại
        </Button>
      </Card>
    );
  }

  if (isError) {
    return (
      <Card role="alert" className="flex flex-col items-center p-6 text-center sm:p-8">
        <ExclamationCircleIcon className="size-8 text-urgent-fg" aria-hidden="true" />
        <p className="mt-2 text-ui font-semibold text-heading">Không tải được thông tin tài khoản.</p>
        <Button type="button" variant="outline" size="sm" onClick={() => refetch()} className="mt-3">
          Thử lại
        </Button>
      </Card>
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
