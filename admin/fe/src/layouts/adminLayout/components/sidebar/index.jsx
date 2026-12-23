import SidebarNav from '~/layouts/adminLayout/components/sidebarNav';

export default function Sidebar() {
  return (
    <aside className="sticky top-0 hidden h-screen w-sidebar shrink-0 bg-canvas-dark lg:block">
      <SidebarNav />
    </aside>
  );
}
