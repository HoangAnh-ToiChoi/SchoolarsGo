import ProfileField from '~/pages/profile/components/profileField';

// Một nhóm ô của form hồ sơ: tiêu đề, ghi chú ai điền phần này, nút phụ (nếu có) rồi lưới ô nhập
export default function ProfileFieldGroup({ id, title, note, action, fields, values, errors, onChange, children }) {
  const titleId = `${id}-title`;
  const noteId = `${id}-note`;

  return (
    <div role="group" aria-labelledby={titleId} aria-describedby={noteId} className="space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-line pb-3">
        <div className="min-w-0 max-w-xl">
          <h2 id={titleId} className="text-lg font-semibold text-heading">{title}</h2>
          <p id={noteId} className="mt-1 text-ui text-fg-muted">{note}</p>
        </div>
        {action}
      </div>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        {fields.map((field) => (
          <ProfileField
            key={field.key}
            field={field}
            value={values[field.key] ?? ''}
            error={errors[field.key]}
            onChange={onChange}
          />
        ))}
        {children}
      </div>
    </div>
  );
}
