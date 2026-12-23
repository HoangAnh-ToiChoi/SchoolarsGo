import { useId } from 'react';
import { InformationCircleIcon } from '@heroicons/react/24/solid';

import { NOTIFICATION_PREFERENCE_ITEMS } from '~/pages/profile/constants';
import { getNotificationPrefNotice, resolvePreferenceValue } from '~/pages/profile/helpers';
import { useNotificationPreferences } from '~/pages/profile/hooks';
import { cn } from '~/utils/cn';

// Khối công tắc cài đặt thông báo mức 2 theo hồ sơ, quyền AI và email tóm tắt hằng tuần (F18)
export default function NotificationPreferences({ profile }) {
  const idPrefix = useId();
  const { pendingKey, isSaving, togglePreference } = useNotificationPreferences();
  const notice = getNotificationPrefNotice(profile);

  return (
    <div className="space-y-3">
      <ul className="space-y-2.5">
        {NOTIFICATION_PREFERENCE_ITEMS.map((item) => {
          const checked = resolvePreferenceValue(profile, item);
          const labelId = `${idPrefix}-label-${item.key}`;
          const descId = `${idPrefix}-desc-${item.key}`;
          const isCurrentPending = pendingKey === item.key;

          return (
            <li
              key={item.key}
              className="flex items-start justify-between gap-3 rounded-inner border border-line bg-canvas p-4"
            >
              <div className="min-w-0">
                <p id={labelId} className="text-ui font-semibold text-heading">
                  {item.label}
                </p>
                <p id={descId} className="mt-0.5 break-words text-label text-fg-muted">
                  {item.description}
                </p>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={checked}
                aria-busy={isCurrentPending}
                aria-labelledby={labelId}
                aria-describedby={descId}
                onClick={() => togglePreference(item, checked)}
                disabled={isSaving}
                className={cn(
                  'mt-0.5 flex h-6 w-11 shrink-0 items-center rounded-full p-0.5 transition-colors duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40 focus-visible:ring-offset-2 disabled:opacity-50',
                  checked ? 'bg-brand-600 hover:bg-brand-700' : 'bg-fg-muted hover:bg-fg-soft'
                )}
              >
                <span
                  aria-hidden="true"
                  className={cn(
                    'size-5 rounded-full bg-surface transition-transform duration-200 motion-reduce:transition-none',
                    checked && 'translate-x-5'
                  )}
                />
              </button>
            </li>
          );
        })}
      </ul>

      {notice && (
        <p
          role="status"
          className="flex items-start gap-2 rounded-inner border border-soon-line bg-soon-bg px-3.5 py-2.5 text-label text-soon-fg"
        >
          <InformationCircleIcon className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
          <span className="min-w-0 break-words">{notice}</span>
        </p>
      )}
    </div>
  );
}
