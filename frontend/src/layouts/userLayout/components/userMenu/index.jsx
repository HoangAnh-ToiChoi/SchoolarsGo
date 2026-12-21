import { Link } from 'react-router-dom';
import { useSelector } from 'react-redux';
import {
  ArrowRightStartOnRectangleIcon,
  BellIcon,
  Cog6ToothIcon,
  UserIcon,
} from '@heroicons/react/24/solid';

import { Button } from '~/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '~/components/ui/dropdownMenu';
import UserAvatar from '~/layouts/userLayout/components/userAvatar';
import { useLogout } from '~/hooks/useAuth';
import { getInitials } from '~/layouts/userLayout/helpers';
import { selectUser } from '~/store/slices/authSlice';
import { ROUTES } from '~/utils/routes';

const ROLE_LABELS = { admin: 'Quản trị viên', user: 'Sinh viên' };

// Avatar tròn 40px nền mực trên Header UI 2.0: bấm mở menu hồ sơ, theo dõi học bổng và đăng xuất.
export default function UserMenu() {
  const user = useSelector(selectUser);
  const logout = useLogout();

  if (!user) {
    return (
      <Button asChild className="px-4">
        <Link to={ROUTES.login}>Đăng nhập</Link>
      </Button>
    );
  }

  const initials = getInitials(user.full_name || 'SG');
  const roleLabel = ROLE_LABELS[user.role] ?? ROLE_LABELS.user;

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        aria-label="Tài khoản"
        className="flex size-10 shrink-0 items-center justify-center rounded-pill transition-opacity duration-150 hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40"
      >
        <UserAvatar src={user.avatar_url} initials={initials} className="size-10" />
      </DropdownMenuTrigger>

      <DropdownMenuContent align="end" sideOffset={8} className="w-user-menu rounded-tile border-line p-1.5 shadow-menu">
        <div className="flex items-center gap-2.5 px-2 pb-2.5 pt-2">
          <UserAvatar src={user.avatar_url} initials={initials} className="size-9" />
          <div className="min-w-0">
            <p className="truncate text-ui font-semibold text-heading">{user.full_name}</p>
            <p className="truncate text-label text-fg-muted">{roleLabel}</p>
          </div>
        </div>
        <DropdownMenuSeparator className="-mx-1.5 bg-line-soft" />
        <MenuLink to={ROUTES.profile} icon={UserIcon}>Hồ sơ cá nhân</MenuLink>
        <MenuLink to={ROUTES.scholarshipAlerts} icon={BellIcon}>Nhắc học bổng mới</MenuLink>
        {user.role === 'admin' && (
          <MenuLink to={ROUTES.admin.dashboard} icon={Cog6ToothIcon}>Trang quản trị</MenuLink>
        )}
        <DropdownMenuSeparator className="-mx-1.5 bg-line-soft" />
        <DropdownMenuItem
          onSelect={() => logout.mutate()}
          className="h-9 gap-2.5 rounded-control px-2.5 text-danger-600 focus:bg-brand-50 focus:text-danger-600"
        >
          <ArrowRightStartOnRectangleIcon className="size-4" aria-hidden="true" />
          Đăng xuất
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

function MenuLink({ to, icon: Icon, children }) {
  return (
    <DropdownMenuItem asChild className="h-9 gap-2.5 rounded-control px-2.5 text-heading focus:bg-hover">
      <Link to={to}>
        <Icon className="size-4 text-fg-muted" aria-hidden="true" />
        {children}
      </Link>
    </DropdownMenuItem>
  );
}
