import {
  KeyIcon,
  LockClosedIcon,
  LockOpenIcon,
  ShieldCheckIcon,
  ShieldExclamationIcon,
} from '@heroicons/react/20/solid';

import { Badge } from '~/components/ui/badge';
import { LOGIN_LOCK_LABEL } from '~/pages/admin/users/constants';
import { getLoginLockState, isUserActive } from '~/pages/admin/users/helpers';
import { formatDate } from '~/utils/format';

export default function UserRow({
  user,
  onChangeRole,
  isRolePending,
  onUnlockLogin,
  isUnlockPending,
  onToggleStatus,
  isStatusPending,
}) {
  const isActive = isUserActive(user);
  const loginLock = getLoginLockState(user);

  return (
    <tr className="transition-colors hover:bg-hover/70">
      <td className="px-4 py-4">
        <p className="font-semibold text-heading">{user.full_name || '—'}</p>
        <p className="mt-0.5 text-label text-fg-muted">{user.email}</p>
      </td>
      <td className="px-4 py-4">
        <Badge variant={user.role === 'admin' ? 'secondary' : 'neutral'}>{user.role}</Badge>
      </td>
      <td className="px-4 py-4">
        <div className="flex flex-wrap items-center gap-1.5">
          <Badge variant={isActive ? 'open' : 'urgent'}>{isActive ? 'Hoạt động' : 'Đã khóa'}</Badge>
          {loginLock && <Badge variant="soon">{LOGIN_LOCK_LABEL[loginLock]}</Badge>}
        </div>
      </td>
      <td className="px-4 py-4 text-label text-fg-muted">{formatDate(user.created_at)}</td>
      <td className="px-4 py-4">
        <div className="flex items-center justify-end gap-1">
          {loginLock && (
            <button
              type="button"
              onClick={() => onUnlockLogin(user)}
              disabled={isUnlockPending}
              title="Mở khóa đăng nhập (do nhập sai mật khẩu)"
              aria-label={`Mở khóa đăng nhập cho ${user.email}`}
              className="rounded-control p-2 text-soon-fg transition-colors hover:bg-soon-bg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40 disabled:opacity-40"
            >
              <KeyIcon className="size-4" aria-hidden="true" />
            </button>
          )}
          {user.role === 'user' ? (
            <button
              type="button"
              onClick={() => onChangeRole(user.id, 'admin')}
              disabled={isRolePending}
              title="Nâng lên Admin"
              aria-label={`Nâng quyền Admin cho ${user.email}`}
              className="rounded-control p-2 text-heading transition-colors hover:bg-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40 disabled:opacity-40"
            >
              <ShieldCheckIcon className="size-4" aria-hidden="true" />
            </button>
          ) : (
            <button
              type="button"
              onClick={() => onChangeRole(user.id, 'user')}
              disabled={isRolePending}
              title="Hạ xuống User"
              aria-label={`Hạ quyền User cho ${user.email}`}
              className="rounded-control p-2 text-fg-muted transition-colors hover:bg-hover hover:text-heading focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40 disabled:opacity-40"
            >
              <ShieldExclamationIcon className="size-4" aria-hidden="true" />
            </button>
          )}
          <button
            type="button"
            onClick={() => onToggleStatus(user)}
            disabled={isStatusPending}
            className={`inline-flex items-center gap-1 rounded-pill px-2.5 py-1.5 text-label font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40 disabled:opacity-40 ${
              isActive
                ? 'text-urgent-fg hover:bg-urgent-bg'
                : 'text-open-fg hover:bg-open-bg'
            }`}
          >
            {isActive ? (
              <>
                <LockClosedIcon className="size-3.5" aria-hidden="true" />
                Khóa
              </>
            ) : (
              <>
                <LockOpenIcon className="size-3.5" aria-hidden="true" />
                Mở
              </>
            )}
          </button>
        </div>
      </td>
    </tr>
  );
}
