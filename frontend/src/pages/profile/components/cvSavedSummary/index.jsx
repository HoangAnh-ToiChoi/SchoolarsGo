// Những gì AI đã đọc từ CV và ghi vào hồ sơ: các trường hồ sơ, rồi lĩnh vực + kỹ năng dạng chip
function TagGroup({ title, tags }) {
  if (tags.length === 0) return null;

  return (
    <div>
      <p className="text-label font-semibold text-fg-muted">{title}</p>
      <ul className="mt-1.5 flex flex-wrap gap-1.5">
        {tags.map((tag) => (
          <li key={tag} className="rounded-pill border border-line bg-surface px-3 py-1 text-label text-heading">
            {tag}
          </li>
        ))}
      </ul>
    </div>
  );
}

export default function CvSavedSummary({ summary }) {
  const { rows, fields, skills } = summary;
  const isEmpty = rows.length === 0 && fields.length === 0 && skills.length === 0;

  if (isEmpty) {
    return <p className="text-ui text-fg-muted">AI không đọc được thông tin nào từ CV này. Hồ sơ giữ nguyên.</p>;
  }

  return (
    <div className="space-y-4 rounded-inner border border-line bg-canvas p-4">
      {rows.length > 0 && (
        <dl className="space-y-2">
          {rows.map((row) => (
            <div key={row.key} className="flex flex-col gap-0.5 sm:flex-row sm:gap-4">
              <dt className="shrink-0 text-label font-semibold text-fg-muted sm:w-40">{row.label}</dt>
              <dd className="min-w-0 break-words text-ui text-heading">{row.value}</dd>
            </div>
          ))}
        </dl>
      )}
      <TagGroup title="Lĩnh vực phù hợp" tags={fields} />
      <TagGroup title="Kỹ năng" tags={skills} />
    </div>
  );
}
