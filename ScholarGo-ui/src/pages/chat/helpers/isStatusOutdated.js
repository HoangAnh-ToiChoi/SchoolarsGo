// Mỗi kết quả của một lượt cho biết gì về trợ lý (`online`) và người hỏi (`consented`). Khóa: 'ai', hoặc lý do về chế độ cơ bản
const TURN_FACTS = Object.freeze({
  ai: { online: true, consented: true },
  noConsent: { online: true, consented: false },
  offline: { online: false },
  busy: { online: true, consented: true },
  dailyLimit: { consented: true },
});

/**
 * Kết quả của lượt vừa hỏi (`draft` từ applyChatEvent) có trái với trạng thái trợ lý trang đang giữ không. Trang không tự hỏi lại
 * trạng thái, còn API hỏi lại laptop mỗi 60 giây: mở trang lúc trợ lý tắt rồi trợ lý bật thì API mời bật mà trang không có nút.
 */
export function isStatusOutdated(status, { mode, basicReason }) {
  const facts = TURN_FACTS[mode === 'ai' ? mode : basicReason];
  if (!status || !facts) return false;
  const held = { online: Boolean(status.online), consented: Boolean(status.consent?.chat) };
  return Object.entries(facts).some(([key, value]) => held[key] !== value);
}
