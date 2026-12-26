import { useId, useState } from 'react';

import ExternalLink from '~/components/common/externalLink';
import { Button } from '~/components/ui/button';
import { DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '~/components/ui/dialog';
import { GROQ_PRIVACY_URL } from '~/pages/chat/constants';
import { useSaveConsent } from '~/pages/chat/hooks';

// Nội dung hộp thoại "Bật trợ lý AI". Thiết kế ragChatbot.md mục 6: ô đồng ý không tích sẵn; ô chia sẻ câu hỏi là
// lựa chọn riêng, không bắt buộc. Đồng ý xong cache trạng thái đổi, hộp thoại tự đóng (enableAiBar biến mất)
export default function ConsentForm({ hadOldVersion, onCancel }) {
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
    <form onSubmit={handleSubmit} className="flex flex-col gap-5">
      <DialogHeader>
        <DialogTitle>Bật trợ lý AI</DialogTitle>
        <DialogDescription>
          {hadOldVersion
            ? 'Nội dung đồng ý đã được cập nhật. Bạn đọc lại và đồng ý để tiếp tục dùng trợ lý AI.'
            : 'Trợ lý AI dùng Groq, một dịch vụ AI bên thứ ba ở nước ngoài, để hiểu câu hỏi và viết câu trả lời từ dữ liệu học bổng của ScholarsGo, có trích nguồn để bạn kiểm tra.'}
        </DialogDescription>
        <ExternalLink href={GROQ_PRIVACY_URL} className="w-fit text-ui font-medium text-brand-600 underline-offset-2 hover:underline focus-visible:underline">
          Chính sách quyền riêng tư của Groq
        </ExternalLink>
      </DialogHeader>

      <ul className="list-disc space-y-1.5 pl-5 text-ui text-fg">
        <li>
          Mỗi lần hỏi, ScholarsGo gửi tới Groq: câu hỏi, tối đa 12 tin gần nhất của hội thoại, và một phần hồ sơ (GPA và
          thang điểm, chứng chỉ kèm điểm, trình độ tiếng Anh, bậc học và ngành hiện tại, quốc tịch, nước, ngành, bậc học
          và kỳ nhập học muốn đến). Không gửi tên, email, số điện thoại.
        </li>
        <li>
          Số điện thoại, email, số giấy tờ trong câu hỏi được tự động che trước khi gửi, nhưng việc che có thể sót nên bạn
          đừng ghi các thông tin này vào câu hỏi.
        </li>
        <li>Câu hỏi và câu trả lời được lưu để bạn xem lại; bạn xóa hội thoại bất cứ lúc nào (xóa hẳn, không khôi phục).</li>
        <li>Bạn rút lại đồng ý bất cứ lúc nào; khi đó chat chuyển về chế độ cơ bản, không gửi gì cho AI.</li>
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
            <span className="font-semibold">Tôi đồng ý</span> cho ScholarsGo gửi câu hỏi, lịch sử hội thoại và phần hồ sơ nêu
            trên tới Groq để trả lời, và lưu hội thoại như trên.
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

      <DialogFooter className="mt-0">
        <Button type="button" variant="outline" onClick={onCancel} disabled={isPending}>
          Để sau
        </Button>
        <Button type="submit" disabled={!agreed} loading={isPending}>
          {isPending ? 'Đang lưu…' : 'Bật trợ lý AI'}
        </Button>
      </DialogFooter>
    </form>
  );
}
