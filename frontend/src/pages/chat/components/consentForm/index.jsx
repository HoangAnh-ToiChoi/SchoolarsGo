import { useId, useState } from 'react';
import { ShieldCheckIcon } from '@heroicons/react/24/solid';

import { Button } from '~/components/ui/button';
import { Card } from '~/components/ui/card';
import { useSaveConsent } from '~/pages/chat/hooks';

// Thiết kế ragChatbot.md mục 6: ô đồng ý không tích sẵn; ô chia sẻ câu hỏi là lựa chọn riêng, không bắt buộc
export default function ConsentForm({ hadOldVersion }) {
  const chatId = useId();
  const shareId = useId();
  const [agreed, setAgreed] = useState(false);
  const [shareQuestions, setShareQuestions] = useState(false);
  const { mutate, isPending, isError, error } = useSaveConsent();

  const handleSubmit = (e) => {
    e.preventDefault();
    if (agreed) mutate({ chat: true, shareQuestions });
  };

  return (
    <Card className="mx-auto w-full max-w-2xl p-5 sm:p-8">
      <form onSubmit={handleSubmit} className="flex flex-col gap-5">
        <div className="flex items-start gap-3">
          <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-hover text-heading">
            <ShieldCheckIcon className="size-5" aria-hidden="true" />
          </span>
          <div className="min-w-0">
            <h1 className="text-card-title text-heading">Trước khi dùng trợ lý AI</h1>
            <p className="mt-1 text-ui text-fg-muted">
              {hadOldVersion
                ? 'Nội dung đồng ý đã được cập nhật. Bạn đọc lại và đồng ý để tiếp tục hỏi trợ lý.'
                : 'Trợ lý trả lời dựa trên dữ liệu học bổng và cẩm nang của ScholarsGo, có trích nguồn để bạn kiểm tra.'}
            </p>
          </div>
        </div>

        <ul className="list-disc space-y-1.5 pl-5 text-ui text-fg">
          <li>Câu hỏi và câu trả lời được lưu để bạn xem lại; bạn xóa hội thoại bất cứ lúc nào (xóa hẳn, không khôi phục).</li>
          <li>Trợ lý dùng một phần hồ sơ (GPA, chứng chỉ, ngành, nước muốn đến) để trả lời sát hơn, không dùng tên hay email.</li>
          <li>Số điện thoại, email, số giấy tờ trong câu hỏi được che trước khi ghi nhật ký kỹ thuật. Khi trợ lý AI tắt, câu hỏi được trả lời ở chế độ cơ bản.</li>
        </ul>

        <div className="flex flex-col gap-3">
          <label htmlFor={chatId} className="flex cursor-pointer items-start gap-3 rounded-control border border-line p-3 hover:bg-hover">
            <input
              id={chatId}
              type="checkbox"
              checked={agreed}
              onChange={(e) => setAgreed(e.target.checked)}
              className="mt-0.5 size-4 shrink-0 accent-brand-600"
            />
            <span className="text-ui text-fg">
              <span className="font-semibold">Tôi đồng ý</span> cho ScholarsGo lưu hội thoại với trợ lý AI như trên.
            </span>
          </label>
          <label htmlFor={shareId} className="flex cursor-pointer items-start gap-3 rounded-control border border-line p-3 hover:bg-hover">
            <input
              id={shareId}
              type="checkbox"
              checked={shareQuestions}
              onChange={(e) => setShareQuestions(e.target.checked)}
              className="mt-0.5 size-4 shrink-0 accent-brand-600"
            />
            <span className="text-ui text-fg">
              <span className="font-semibold">Không bắt buộc:</span> cho phép dùng câu hỏi của tôi (đã che số điện thoại, email,
              số giấy tờ) để kiểm tra và cải thiện trợ lý.
            </span>
          </label>
        </div>

        {isError && (
          <p role="alert" className="text-ui text-urgent-fg">
            {error?.message || 'Không lưu được lựa chọn, vui lòng thử lại.'}
          </p>
        )}

        <Button type="submit" disabled={!agreed || isPending} className="self-start">
          {isPending ? 'Đang lưu…' : 'Bắt đầu hỏi trợ lý'}
        </Button>
      </form>
    </Card>
  );
}
