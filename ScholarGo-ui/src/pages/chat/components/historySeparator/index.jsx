export default function HistorySeparator() {
  return (
    <div className="my-5 flex items-center gap-3">
      <div className="h-px flex-1 bg-line" />
      <span className="shrink-0 rounded-pill border border-line bg-canvas px-3 py-0.5 text-label font-medium text-fg-muted">
        Cuộc trò chuyện trước
      </span>
      <div className="h-px flex-1 bg-line" />
    </div>
  );
}
