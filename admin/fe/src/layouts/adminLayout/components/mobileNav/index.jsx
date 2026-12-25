import { useRef } from 'react';
import { Bars3Icon, XMarkIcon } from '@heroicons/react/24/outline';

import SidebarNav from '~/layouts/adminLayout/components/sidebarNav';

const BUTTON_CLASS =
  'flex size-11 items-center justify-center rounded-control transition-colors focus-visible:outline-none focus-visible:ring-2';

// Dưới 1024px: nút ba gạch mở ngăn kéo chứa cả 8 mục. <dialog> gốc lo giữ focus, phím Esc và trả focus khi đóng
export default function MobileNav() {
  const dialogRef = useRef(null);
  const close = () => dialogRef.current.close();
  const closeOnBackdrop = (event) => event.target === dialogRef.current && close();

  return (
    <div className="lg:hidden">
      <button type="button" aria-label="Mở menu quản trị" onClick={() => dialogRef.current.showModal()} className={`${BUTTON_CLASS} -ml-2 text-heading hover:bg-hover focus-visible:ring-ring/40`}>
        <Bars3Icon className="size-6" aria-hidden="true" />
      </button>
      <dialog
        ref={dialogRef}
        aria-label="Menu quản trị"
        onClick={closeOnBackdrop}
        className="m-0 h-dvh max-h-none w-drawer max-w-full bg-canvas-dark p-0 backdrop:bg-neutral-900/50"
      >
        <button type="button" aria-label="Đóng menu" onClick={close} className={`${BUTTON_CLASS} absolute right-2 top-4 z-10 text-white/70 hover:text-white focus-visible:ring-brand-dark`}>
          <XMarkIcon className="size-6" aria-hidden="true" />
        </button>
        <SidebarNav onNavigate={close} />
      </dialog>
    </div>
  );
}
