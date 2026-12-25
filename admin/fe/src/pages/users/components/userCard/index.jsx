import { KeyIcon, LockClosedIcon, LockOpenIcon, ShieldCheckIcon, ShieldExclamationIcon } from '@heroicons/react/20/solid';

import IconButton from '~/components/iconButton';
import { Badge } from '~/components/ui/badge';
import { LOGIN_LOCK_LABEL, ROLE_LABELS } from '~/pages/users/constants';
import { getLoginLockState, isUserActive } from '~/pages/users/helpers';
import { formatDate, formatDateTime } from '~/utils/format';
import { labelOf } from '~/utils/scholarship';

// Thẻ người dùng trên mobile (< md): hiển thị đầy đủ thông tin và nút thao tác không cần cuộn ngang
export default function UserCard({ user, isSelf, actions }) {
  const isActive = isUserActive(user);
  const isAdmin = user.role === 'admin';
  const loginLock = getLoginLockState(user);

  return (
    <li className="space-y-3 p-4">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="truncate text-ui font-semibold text-heading">{user.full_name || '—'}</p>
          <p className="truncate text-label text-fg-muted">{user.email}</p>
        </div>
        <Badge variant={isAdmin ? 'abroad' : 'neutral'}>{labelOf(ROLE_LABELS, user.role)}</Badge>
      </div>

      <div className="flex flex-wrap items-center gap-1.5">
        <Badge variant={isActive ? 'open' : 'urgent'}>{isActive ? 'Hoạt động' : 'Đã khóa'}</Badge>
        {loginLock && <Badge variant="soon">{LOGIN_LOCK_LABEL[loginLock]}</Badge>}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-line-soft pt-2.5 text-label text-fg-muted">
        <div className="space-y-0.5">
          <p>Tạo: {formatDate(user.created_at)}</p>
          <p>Vào gần nhất: {formatDateTime(user.last_login_at) || 'Chưa vào'}</p>
        </div>
        {isSelf ? (
          <span className="text-label font-medium text-fg-muted">Tài khoản của bạn</span>
        ) : (
          <div className="flex items-center">
            {loginLock && (
              <IconButton icon={KeyIcon} tone="soon" label={`Mở khóa đăng nhập cho ${user.email}`} disabled={actions.isPending} onClick={() => actions.unlockLogin(user)} />
            )}
            <IconButton
              icon={isAdmin ? ShieldExclamationIcon : ShieldCheckIcon}
              tone={isAdmin ? 'muted' : 'default'}
              label={isAdmin ? `Bỏ quyền quản trị của ${user.email}` : `Cấp quyền quản trị cho ${user.email}`}
              disabled={actions.isPending}
              onClick={() => actions.toggleRole(user)}
            />
            <IconButton
              icon={isActive ? LockClosedIcon : LockOpenIcon}
              tone={isActive ? 'danger' : 'default'}
              label={isActive ? `Khóa tài khoản ${user.email}` : `Mở tài khoản ${user.email}`}
              disabled={actions.isPending}
              onClick={() => actions.toggleStatus(user)}
            />
          </div>
        )}
      </div>
    </li>
  );
}
