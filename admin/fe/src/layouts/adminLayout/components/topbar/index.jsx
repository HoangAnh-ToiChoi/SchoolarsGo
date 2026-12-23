import { useMe } from '~/hooks/useSession';
import MobileNav from '~/layouts/adminLayout/components/mobileNav';

export default function Topbar() {
  const { data: me } = useMe();
  const name = me?.full_name || me?.email || '';

  return (
    <header className="sticky top-0 z-30 flex h-header items-center gap-3 border-b border-line bg-surface px-4 sm:px-6 lg:px-8">
      <MobileNav />
      <div className="ml-auto flex min-w-0 items-center gap-3">
        <div className="min-w-0 text-right">
          <p className="truncate text-ui font-semibold text-heading">{name}</p>
          <p className="hidden truncate text-label text-fg-muted sm:block">{me?.email}</p>
        </div>
        <span aria-hidden="true" className="flex size-10 shrink-0 items-center justify-center rounded-pill bg-heading text-ui font-bold text-white">
          {name.trim().charAt(0).toUpperCase()}
        </span>
      </div>
    </header>
  );
}
