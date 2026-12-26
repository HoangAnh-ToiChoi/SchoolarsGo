import { useState } from 'react';
import { SparklesIcon } from '@heroicons/react/24/solid';

import { Button } from '~/components/ui/button';
import { Dialog } from '~/components/ui/dialog';
import ConsentForm from '~/pages/chat/components/consentForm';

// Chưa đồng ý dùng AI: vẫn hỏi được ở chế độ cơ bản (không gửi gì cho AI); thanh này mời bật trợ lý, không chặn ô nhập.
// Trợ lý đang tắt (`canEnable` false) thì chỉ còn câu thông báo: bật xong người dùng cũng chưa hỏi AI được
// Câu báo hội thoại được lưu phải hiện ở mọi bề ngang: người chưa bật AI chỉ được báo ở đây
export default function EnableAiBar({ canEnable, hadOldVersion }) {
  const [open, setOpen] = useState(false);

  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-2 border-b border-line bg-canvas px-4 py-2.5">
      <p className="min-w-0 flex-1 text-label text-fg-muted">
        {/* Điện thoại: tên chế độ đã có ở dòng ngay trên (AssistantStatus); bỏ câu này và biểu tượng của nút để chữ không bị ép thành 7 dòng */}
        <span className="hidden sm:inline">
          <span className="font-semibold text-fg">Chế độ cơ bản:</span> trả lời bằng tra cứu có sẵn.{' '}
        </span>
        Câu hỏi không gửi cho AI. Hội thoại vẫn được lưu, bạn xóa được bất cứ lúc nào.
      </p>
      {/* Không dùng màu đỏ: nút đỏ duy nhất của khung chat là nút gửi câu hỏi */}
      {canEnable && (
        <Button type="button" variant="secondary" onClick={() => setOpen(true)} className="shrink-0">
          <SparklesIcon aria-hidden="true" className="hidden sm:block" />
          Bật trợ lý AI
        </Button>
      )}
      <Dialog open={open && canEnable} onOpenChange={setOpen} className="max-w-2xl">
        {open && <ConsentForm hadOldVersion={hadOldVersion} onCancel={() => setOpen(false)} />}
      </Dialog>
    </div>
  );
}
