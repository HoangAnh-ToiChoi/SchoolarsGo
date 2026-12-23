import { CHAT_AI_DAILY_WINDOW_MS } from '~/constants/chat.js';

/**
 * Đếm lượt AI của mỗi người trong 24 giờ, giữ trong RAM. Số đếm trong DB giảm khi người dùng xóa hội thoại và không
 * thấy lượt bị ngắt trước chữ đầu tiên, nên chỉ dựa vào DB thì trần mỗi ngày bị lách. Khởi động lại thì mất số này.
 */
class RecentTurnCounter {
  #turns = new Map();

  add(userId, now = Date.now()) {
    this.#turns.set(userId, [...this.#recent(userId, now), now]);
  }

  count(userId, now = Date.now()) {
    const recent = this.#recent(userId, now);
    if (recent.length === 0) this.#turns.delete(userId);
    return recent.length;
  }

  #recent(userId, now) {
    return (this.#turns.get(userId) ?? []).filter(time => now - time < CHAT_AI_DAILY_WINDOW_MS);
  }
}

export default RecentTurnCounter;
