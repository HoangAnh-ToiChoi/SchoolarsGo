import { createContext, useContext, useEffect, useId, useRef } from 'react';
import { XMarkIcon } from '@heroicons/react/20/solid';

import { cn } from '~/utils/cn';

const DialogContext = createContext({ titleId: undefined });

function isClickOutside(dialog, event) {
  const rect = dialog.getBoundingClientRect();
  return (
    event.clientX < rect.left ||
    event.clientX > rect.right ||
    event.clientY < rect.top ||
    event.clientY > rect.bottom
  );
}

// Dùng thẻ <dialog> gốc với showModal() để trình duyệt lo top-layer, giữ focus, Esc và trả focus khi đóng
export function Dialog({ open, onOpenChange, className, dismissible = true, children }) {
  const dialogRef = useRef(null);
  const pressedOutsideRef = useRef(false);
  const titleId = useId();

  useEffect(() => {
    const el = dialogRef.current;
    if (!el) return;

    if (open && !el.open) el.showModal();
    else if (!open && el.open) el.close();
  }, [open]);

  const handleCancel = (e) => {
    e.preventDefault();
    if (dismissible) onOpenChange?.(false);
  };

  const handlePointerDown = (e) => {
    const el = dialogRef.current;
    pressedOutsideRef.current = Boolean(dismissible && el && isClickOutside(el, e));
  };

  const handlePointerUp = (e) => {
    const el = dialogRef.current;
    if (dismissible && pressedOutsideRef.current && el && isClickOutside(el, e)) {
      onOpenChange?.(false);
    }
    pressedOutsideRef.current = false;
  };

  return (
    <DialogContext.Provider value={{ titleId }}>
      <dialog
        ref={dialogRef}
        aria-labelledby={titleId}
        onCancel={handleCancel}
        onPointerDown={handlePointerDown}
        onPointerUp={handlePointerUp}
        className={cn(
          'm-auto max-h-[90dvh] w-[min(100vw-2rem,48rem)] overflow-y-auto rounded-tile border border-line bg-surface p-0 text-fg shadow-menu backdrop:bg-neutral-900/45',
          className
        )}
      >
        <div className="relative p-5 sm:p-6">
          <button
            type="button"
            disabled={!dismissible}
            onClick={() => dismissible && onOpenChange?.(false)}
            className="absolute right-4 top-4 flex h-control w-10 items-center justify-center rounded-control text-fg-muted transition-colors hover:bg-hover hover:text-fg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40 disabled:pointer-events-none disabled:opacity-50"
          >
            <XMarkIcon className="size-5" aria-hidden="true" />
            <span className="sr-only">Đóng hộp thoại</span>
          </button>
          {children}
        </div>
      </dialog>
    </DialogContext.Provider>
  );
}

export function DialogHeader({ className, ...props }) {
  return <div className={cn('flex flex-col gap-1 pr-10', className)} {...props} />;
}

export function DialogTitle({ className, ...props }) {
  const { titleId } = useContext(DialogContext);
  return <h2 id={titleId} className={cn('text-lg font-semibold text-heading', className)} {...props} />;
}

export function DialogDescription({ className, ...props }) {
  return <p className={cn('text-ui text-fg-muted', className)} {...props} />;
}

export function DialogFooter({ className, ...props }) {
  return <div className={cn('mt-5 flex flex-col-reverse gap-2 border-t border-line pt-4 sm:flex-row sm:justify-end', className)} {...props} />;
}
