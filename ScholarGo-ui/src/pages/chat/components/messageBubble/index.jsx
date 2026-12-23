import { SparklesIcon, UserIcon } from '@heroicons/react/20/solid';

import CopyButton from '~/pages/chat/components/copyButton';
import { CHAT_ALLOWED_TAGS } from '~/pages/chat/constants';
import { toChatHtml } from '~/pages/chat/helpers';
import { sanitizeHtml } from '~/utils/security';

// Bong bóng tin nhắn UI 2.0: người dùng nền đỏ (#CC2C2C chữ trắng), AI nền xám sương (#F5F5F7 chữ mực).
export default function MessageBubble({ message, showAvatar = true }) {
  const isUser = message.role === 'user';
  const html = sanitizeHtml(toChatHtml(message.content), CHAT_ALLOWED_TAGS);

  return (
    <div className={`mb-3.5 flex items-end gap-3 ${isUser ? 'flex-row-reverse' : ''}`}>
      {showAvatar ? (
        <span
          aria-hidden="true"
          className={`flex size-8 shrink-0 items-center justify-center rounded-pill ${
            isUser ? 'bg-brand-600 text-white' : 'bg-heading text-white'
          }`}
        >
          {isUser ? <UserIcon className="size-4" /> : <SparklesIcon className="size-4" />}
        </span>
      ) : (
        <span className="w-8 shrink-0" aria-hidden="true" />
      )}

      <div className={`flex min-w-0 max-w-[82%] flex-col gap-1 sm:max-w-[72%] ${isUser ? 'items-end' : 'items-start'}`}>
        <div
          className={`break-words rounded-tile px-4 py-3 text-ui leading-relaxed ${
            isUser
              ? 'rounded-tr-sm bg-brand-600 font-medium text-white'
              : 'rounded-tl-sm border border-line bg-canvas text-heading'
          }`}
          dangerouslySetInnerHTML={{ __html: html }}
        />
        {!isUser && <CopyButton text={message.content} />}
      </div>
    </div>
  );
}
