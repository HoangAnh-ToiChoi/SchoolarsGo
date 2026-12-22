// Tiêu đề trang quản trị UI 2.0: tên trang + tổng số bản ghi (chưa có thì ghi "Danh sách …")
export default function AdminPageTitle({ title, total, unit, className = '' }) {
  return (
    <div className={className}>
      <h1 className="text-page-title text-heading">{title}</h1>
      <p className="mt-1 text-ui text-fg-muted">
        {total > 0 ? `${total} ${unit}` : `Danh sách ${unit}`}
      </p>
    </div>
  );
}
