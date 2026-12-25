import toast, { ToastBar, Toaster } from 'react-hot-toast';
import { XMarkIcon } from '@heroicons/react/20/solid';

const TOAST_OPTIONS = {
  className: '!rounded-pill !bg-heading !px-5 !text-ui !font-medium !text-white',
  duration: 3500,
};

// Hiển thị thông báo ở đáy màn hình kèm nút đóng nhanh để admin tắt ngay các thông báo tồn tại lâu (như kết quả mô phỏng 12 giây)
export default function ToastHost() {
  return (
    <Toaster position="bottom-center" toastOptions={TOAST_OPTIONS}>
      {(t) => (
        <ToastBar toast={t}>
          {({ icon, message }) => (
            <div className="flex max-w-full items-start gap-2.5">
              {icon && <span className="mt-0.5 shrink-0">{icon}</span>}
              <div className="min-w-0 flex-1">{message}</div>
              {t.type !== 'loading' && (
                <button
                  type="button"
                  onClick={() => toast.dismiss(t.id)}
                  aria-label="Đóng thông báo"
                  className="-mr-1.5 -mt-0.5 inline-flex size-7 shrink-0 items-center justify-center rounded-pill text-white/75 transition-colors hover:bg-white/15 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/60"
                >
                  <XMarkIcon className="size-4" aria-hidden="true" />
                </button>
              )}
            </div>
          )}
        </ToastBar>
      )}
    </Toaster>
  );
}
