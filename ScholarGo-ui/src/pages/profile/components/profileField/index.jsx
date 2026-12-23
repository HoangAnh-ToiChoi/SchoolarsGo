import { CONTROL_CLASS } from '~/pages/profile/constants';
import { withCurrentOption } from '~/pages/profile/helpers';
import { cn } from '~/utils/cn';

// Một ô của form hồ sơ, kiểu ô (select, textarea, input) theo cấu hình trong constants/
export default function ProfileField({ field, value, error, onChange }) {
  const id = `field-${field.key}`;

  return (
    <div className={cn('flex flex-col gap-1.5', field.colSpan === 2 && 'md:col-span-2')}>
      <label htmlFor={id} className="text-xs font-semibold text-fg-soft">
        {field.label}
      </label>
      <FieldControl id={id} field={field} value={value} error={error} onChange={(e) => onChange(field.key, e.target.value)} />
      {error && <p className="text-xs text-urgent-fg">{error}</p>}
    </div>
  );
}

function FieldControl({ id, field, value, error, onChange }) {
  if (field.type === 'select') {
    return (
      <select id={id} value={value} onChange={onChange} className={CONTROL_CLASS}>
        <option value="">{field.placeholder}</option>
        {withCurrentOption(field.options, value, field.toLabel).map((opt) => (
          <option key={opt.value} value={opt.value}>{opt.label}</option>
        ))}
      </select>
    );
  }

  if (field.type === 'textarea') {
    return (
      <textarea
        id={id}
        rows={field.rows || 4}
        value={value}
        placeholder={field.placeholder}
        onChange={onChange}
        className={cn(CONTROL_CLASS, 'h-auto py-2 resize-none')}
      />
    );
  }

  const listId = field.datalist ? `list-${field.key}` : undefined;
  return (
    <>
      <input
        id={id}
        type={field.type}
        step={field.step}
        min={field.min}
        max={field.max}
        placeholder={field.placeholder}
        list={listId}
        value={value}
        onChange={onChange}
        className={cn(CONTROL_CLASS, error && 'border-urgent-line focus:border-urgent-fg focus:ring-urgent-fg/20')}
      />
      {field.datalist && (
        <datalist id={listId}>
          {field.datalist.map((option) => (
            <option key={option} value={option} />
          ))}
        </datalist>
      )}
    </>
  );
}
