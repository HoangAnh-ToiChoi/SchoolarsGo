import { useSearchParams } from 'react-router-dom';

const CONVERSATION_PARAM = 'c';
const SCHOLARSHIP_PARAM = 'scholarshipId';

/**
 * Hội thoại đang mở nằm trên URL (?c=<id>) để tải lại trang vẫn đúng chỗ.
 * ?scholarshipId=<id> (từ "Hỏi về học bổng này") = hội thoại mới gắn học bổng, gửi kèm ở tin đầu tiên.
 */
export function useChatSelection() {
  const [searchParams, setSearchParams] = useSearchParams();
  const conversationId = searchParams.get(CONVERSATION_PARAM);
  const scholarshipId = conversationId ? null : searchParams.get(SCHOLARSHIP_PARAM);

  const select = (id) => setSearchParams({ [CONVERSATION_PARAM]: id });
  // replace: hội thoại vừa tạo thay chỗ trang "mới" trong lịch sử, bấm Back không quay về hội thoại rỗng
  const openCreated = (id) => setSearchParams({ [CONVERSATION_PARAM]: id }, { replace: true });
  const startNew = () => setSearchParams({});

  return { conversationId, scholarshipId, select, openCreated, startNew };
}
