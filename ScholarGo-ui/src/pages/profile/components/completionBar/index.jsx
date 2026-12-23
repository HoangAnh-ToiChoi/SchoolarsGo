// Thanh "Hồ sơ hoàn thiện" ở đầu form, kèm các mục còn thiếu
export default function CompletionBar({ percent, missingLabels }) {
  return (
    <div className="rounded-inner border border-line bg-canvas p-4">
      <div className="mb-2 flex items-center justify-between gap-4">
        <p className="text-sm font-medium text-fg">Hồ sơ hoàn thiện</p>
        <span className="text-sm font-bold text-brand-600">{percent}%</span>
      </div>
      <div className="h-2 overflow-hidden rounded-full bg-track">
        <div
          className="h-full rounded-full bg-brand-600 transition-all duration-300"
          style={{ width: `${percent}%` }}
        />
      </div>
      {missingLabels.length > 0 && (
        <p className="mt-2 text-xs text-fg-muted">
          Còn thiếu: {missingLabels.join(', ')}
        </p>
      )}
    </div>
  );
}
