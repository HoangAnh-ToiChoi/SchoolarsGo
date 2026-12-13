import { Link } from 'react-router-dom';
import { ClockIcon, SparklesIcon } from '@heroicons/react/20/solid';

import { DropdownMenuItem } from '~/components/ui/dropdownMenu';
import { getNotificationView } from '~/layouts/userLayout/helpers';
import { cn } from '~/utils/cn';
import { NOTIFICATION_TYPE } from '~/utils/constants';
import { TONE_CLASS } from '~/utils/palette';

export default function NotificationItem({ item, onRead }) {
  const unread = !item.read_at;
  const { tone, to, strong, text, note, reasons } = getNotificationView(item);
  const Icon = item.type === NOTIFICATION_TYPE.newMatch ? SparklesIcon : ClockIcon;

  return (
    <DropdownMenuItem asChild onSelect={onRead} className="items-start gap-3 rounded-control px-2.5 py-2.5 focus:bg-hover">
      <Link to={to}>
        <span className={cn('mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-full', TONE_CLASS[tone]?.box)}>
          <Icon className="size-4" aria-hidden="true" />
        </span>
        <span className="min-w-0 flex-1 break-words">
          <span className={cn('block text-ui-lg leading-snug text-fg', unread && 'font-medium')}>
            {strong && <span className="font-semibold">{strong} </span>}
            {text}
          </span>
          <span className="mt-0.5 block text-label text-fg-muted">{note}</span>
          {reasons.length > 0 && (
            <ul className="mt-1.5 space-y-0.5 border-l-2 border-brand-200 pl-2 text-label text-fg-secondary">
              {reasons.map((reason, idx) => (
                <li key={`${idx}-${reason}`} className="break-words">
                  {reason}
                </li>
              ))}
            </ul>
          )}
        </span>
        {unread && (
          <span className="mt-2 size-2 shrink-0 rounded-full bg-brand-600">
            <span className="sr-only">Chưa đọc</span>
          </span>
        )}
      </Link>
    </DropdownMenuItem>
  );
}
