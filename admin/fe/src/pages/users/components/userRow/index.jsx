import { KeyIcon, LockClosedIcon, LockOpenIcon, ShieldCheckIcon, ShieldExclamationIcon } from '@heroicons/react/20/solid';

import IconButton from '~/components/iconButton';
import { Badge } from '~/components/ui/badge';
import { LOGIN_LOCK_LABEL, ROLE_LABELS } from '~/pages/users/constants';
import { getLoginLockState, isUserActive } from '~/pages/users/helpers';
import { formatDate, formatDateTime } from '~/utils/format';
import { labelOf } from '~/utils/scholarship';

export default function UserRow({ user, isSelf, actions }) {
  const isActive = isUserActive(user);
  const isAdmin = user.role === 'admin';
  const loginLock = getLoginLockState(user);

  return (
    <tr>
      <td className="max-w-xs px-4 py-3">
        <p className="truncate font-semibold text-heading">{user.full_name || '—'}</p>
        <p className="truncate text-label text-fg-muted">{user.email}</p>
      </td>
      <td className="px-4 py-3"><Badge variant={isAdmin ? 'abroad' : 'neutral'}>{labelOf(ROLE_LABELS, user.role)}</Badge></td>
      <td className="px-4 py-3">
        <div className="flex flex-wrap gap-1.5">
          <Badge variant={isActive ? 'open' : 'urgent'}>{isActive ? 'Hoạt động' : 'Đã khóa'}</Badge>
          {loginLock && <Badge variant="soon">{LOGIN_LOCK_LABEL[loginLock]}</Badge>}
        </div>
      </td>
      <td className="whitespace-nowrap px-4 py-3 text-fg-muted">{formatDate(user.created_at)}</td>
      <td className="whitespace-nowrap px-4 py-3 text-fg-muted">{formatDateTime(user.last_login_at) || 'Chưa vào'}</td>
      <td className="px-4 py-3">
        {/* Server cũng chặn tự khóa / tự hạ quyền; ẩn nút để khỏi bấm nhầm */}
        {isSelf ? (
          <p className="text-right text-label text-fg-muted">Tài khoản của bạn</p>
        ) : (
          <div className="flex justify-end">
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
      </td>
    </tr>
  );
}
