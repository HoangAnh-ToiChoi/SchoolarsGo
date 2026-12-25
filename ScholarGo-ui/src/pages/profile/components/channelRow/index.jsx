import { useId } from 'react';

import { CONTROL_CLASS, NOTIFICATION_CHANNEL_OPTIONS } from '~/pages/profile/constants';
import { cn } from '~/utils/cn';

// Một loại thông báo + ô chọn kênh. "Hợp hồ sơ" chưa có quyền AI thì chỉ được để Tắt (server cũng chặn 409)
export default function ChannelRow({ item, value, aiConsent, isSaving, onChange }) {
  const id = useId();
  const locked = item.needsAi && !aiConsent && value === 'off';

  return (
    <li className="flex flex-col gap-3 rounded-inner border border-line bg-canvas p-4 sm:flex-row sm:items-start sm:justify-between">
      <div className="min-w-0">
        <label htmlFor={id} className="text-ui font-semibold text-heading">{item.label}</label>
        <p id={`${id}-desc`} className="mt-0.5 break-words text-label text-fg-muted">{item.description}</p>
      </div>
      <select
        id={id}
        aria-describedby={`${id}-desc`}
        aria-busy={isSaving}
        value={value}
        disabled={isSaving || locked}
        title={locked ? 'Bật "Cho phép AI phân tích hồ sơ" trước' : undefined}
        onChange={(event) => onChange(item.key, event.target.value)}
        className={cn(CONTROL_CLASS, 'sm:w-72 sm:shrink-0')}
      >
        {NOTIFICATION_CHANNEL_OPTIONS.map((option) => (
          <option key={option.value} value={option.value}>{option.label}</option>
        ))}
      </select>
    </li>
  );
}
