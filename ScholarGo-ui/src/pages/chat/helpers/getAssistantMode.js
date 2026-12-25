/**
 * Trạng thái từ GET /chatAi/status → trang chat đang ở chế độ nào:
 * - `isConsented`: đã đồng ý dùng AI (còn rút lại được, kể cả khi trợ lý đang tắt);
 * - `isBasic`: câu hỏi sẽ được trả lời bằng tra cứu có sẵn;
 * - `canEnable`: được mời bật trợ lý AI. Trợ lý tắt thì không mời: đồng ý xong người dùng vẫn không dùng được.
 */
export function getAssistantMode({ online, consent }) {
  const isOnline = Boolean(online);
  const isConsented = Boolean(consent?.chat);
  return { isConsented, isBasic: !isConsented || !isOnline, canEnable: isOnline && !isConsented };
}
