import { Button } from '~/components/ui/button';

// Thông báo thay cho cả trang Hồ sơ: mất mạng, lỗi tải hoặc chưa có hồ sơ
export default function ProfileNotice({ icon: Icon, role, title, description, onRetry }) {
  const isError = role === 'alert';

  return (
    <section
      role={role}
      className={`mx-auto flex max-w-md flex-col items-center rounded-tile border ${isError ? '' : 'border-dashed '}border-line bg-surface p-10 text-center shadow-tile`}
    >
      <Icon className={`size-8 ${isError ? 'text-danger-600' : 'text-fg-muted'}`} aria-hidden="true" />
      <h2 className="mt-3 text-card-title text-heading">{title}</h2>
      <p className="mt-1 text-ui text-fg-muted">{description}</p>
      {onRetry && (
        <Button type="button" variant="outline" onClick={() => onRetry()} className="mt-4">
          Thử lại
        </Button>
      )}
    </section>
  );
}
