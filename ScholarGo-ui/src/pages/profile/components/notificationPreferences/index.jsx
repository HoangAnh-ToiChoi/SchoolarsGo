import { useId } from 'react';
import { InformationCircleIcon } from '@heroicons/react/24/solid';

import { Button } from '~/components/ui/button';
import { Skeleton } from '~/components/ui/skeleton';
import ChannelRow from '~/pages/profile/components/channelRow';
import { AI_CONSENT_ITEM, NOTIFICATION_KIND_ITEMS, NOTIFY_WEEKLY_BUDGET } from '~/pages/profile/constants';
import { getNotificationPrefNotice, resolvePreferenceValue } from '~/pages/profile/helpers';
import { useNotificationChannels, useNotificationPreferences } from '~/pages/profile/hooks';
import { cn } from '~/utils/cn';

// Quyền AI (công tắc hồ sơ): "Hợp hồ sơ" cần bật trước
function ConsentSwitch({ profile }) {
  const idPrefix = useId();
  const { pendingKey, isSaving, togglePreference } = useNotificationPreferences();
  const checked = resolvePreferenceValue(profile, AI_CONSENT_ITEM);

  return (
    <div className="flex items-start justify-between gap-3 rounded-inner border border-line bg-canvas p-4">
      <div className="min-w-0">
        <p id={`${idPrefix}-label`} className="text-ui font-semibold text-heading">{AI_CONSENT_ITEM.label}</p>
        <p id={`${idPrefix}-desc`} className="mt-0.5 break-words text-label text-fg-muted">{AI_CONSENT_ITEM.description}</p>
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        aria-busy={pendingKey === AI_CONSENT_ITEM.key}
        aria-labelledby={`${idPrefix}-label`}
        aria-describedby={`${idPrefix}-desc`}
        onClick={() => togglePreference(AI_CONSENT_ITEM, checked)}
        disabled={isSaving}
        className={cn(
          'mt-0.5 flex h-6 w-11 shrink-0 items-center rounded-full p-0.5 transition-colors duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40 focus-visible:ring-offset-2 disabled:opacity-50',
          checked ? 'bg-brand-600 hover:bg-brand-700' : 'bg-fg-muted hover:bg-fg-soft'
        )}
      >
        <span aria-hidden="true" className={cn('size-5 rounded-full bg-surface transition-transform duration-200 motion-reduce:transition-none', checked && 'translate-x-5')} />
      </button>
    </div>
  );
}

function ChannelList({ profile }) {
  const { channels, isLoading, isError, refetch, savingKey, setChannel } = useNotificationChannels();

  if (isLoading) {
    return (
      <div role="status" aria-label="Đang tải cài đặt thông báo" className="space-y-2.5">
        {NOTIFICATION_KIND_ITEMS.map((item) => <Skeleton key={item.key} className="h-20 w-full rounded-inner" />)}
      </div>
    );
  }
  if (isError || !channels) {
    return (
      <div role="alert" className="flex flex-wrap items-center justify-between gap-3 rounded-inner border border-line p-4 text-ui text-fg-muted">
        Không tải được cài đặt thông báo.
        <Button type="button" variant="outline" size="sm" onClick={() => refetch()}>Thử lại</Button>
      </div>
    );
  }

  const notice = getNotificationPrefNotice(channels, profile);
  return (
    <>
      <ul className="space-y-2.5">
        {NOTIFICATION_KIND_ITEMS.map((item) => (
          <ChannelRow key={item.key} item={item} value={channels[item.key]} aiConsent={Boolean(profile?.ai_consent)} isSaving={savingKey !== null} onChange={setChannel} />
        ))}
      </ul>
      {notice && (
        <p role="status" className="flex items-start gap-2 rounded-inner border border-soon-line bg-soon-bg px-3.5 py-2.5 text-label text-soon-fg">
          <InformationCircleIcon className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
          <span className="min-w-0 break-words">{notice}</span>
        </p>
      )}
    </>
  );
}

// Cài đặt thông báo: mỗi loại chọn kênh nhận (mail ngay, gom thứ Hai, chỉ chuông, tắt) + quyền AI
export default function NotificationPreferences({ profile }) {
  return (
    <div className="space-y-3">
      <p className="text-ui text-fg-muted">
        Chọn cách nhận từng loại. Học bổng mới (3 loại cộng lại) tối đa {NOTIFY_WEEKLY_BUDGET} thông báo mỗi tuần để không làm phiền bạn.
      </p>
      <ChannelList profile={profile} />
      <ConsentSwitch profile={profile} />
    </div>
  );
}
