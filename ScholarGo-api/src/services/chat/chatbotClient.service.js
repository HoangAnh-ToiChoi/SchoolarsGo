import { createHash, createHmac } from 'node:crypto';

import { getChatbotConfig } from '~/configs/chatbot.config.js';
import { CHAT_AI_HEALTH_CACHE_MS, CHAT_AI_HEALTH_TIMEOUT_MS } from '~/constants/chat.js';
import { chatAi as chatAiErrors } from '~/constants/errors.js';
import createChatDeadline from '~/utils/chat/chatDeadline.js';
import hasText from '~/utils/chat/hasText.js';
import { readSse } from '~/utils/chat/sse.js';
import { createSingleFlight } from '~/utils/singleFlight.js';

const OFFLINE = Object.freeze({ online: false, queueLength: 0 });
const HTTP_QUEUE_FULL = 503;
const CLIENT_CLOSED = 'CLIENT_CLOSED';
// Định danh khi ký /health: laptop chỉ cần biết là Express gọi, không cần biết người dùng nào
const HEALTH_CALLER = 'express-health';
// Sau hai sự kiện này laptop không gửi gì nữa (contracts/chat/)
const LAST_EVENTS = new Set(['done', 'error']);

/**
 * Chỗ duy nhất BE gọi chatbot trên laptop (contracts/chat/). Không ném lỗi mạng: laptop tắt, quá giờ, hàng đợi đầy
 * đều trả `{ started: false, reason }` để nơi gọi chuyển chế độ cơ bản.
 */
class ChatbotClient {
  #health = null;
  #checkedAt = 0;
  #flight = createSingleFlight();

  /** { online, queueLength } từ /health, cache 60 s; các lần gọi chồng nhau dùng chung một request. Chỉ gọi khi có người mở /chat hoặc gửi tin (không poll). */
  async getStatus({ now = Date.now() } = {}) {
    const config = getChatbotConfig();
    if (!config.enabled) return OFFLINE;
    if (this.#health && now - this.#checkedAt < CHAT_AI_HEALTH_CACHE_MS) return this.#health;

    return this.#flight.run('health', () => this.#refreshHealth(config, now));
  }

  /**
   * Gửi một lượt tới /v1/chat, gọi `onEvent(event, data)` cho từng sự kiện SSE.
   * Trả { started: false, reason } khi chưa có sự kiện nào (nơi gọi dùng chế độ cơ bản),
   * { started: true, interrupted } khi đã stream; interrupted = kết nối đứt hoặc quá hạn chờ (utils/chat/chatDeadline.js).
   */
  async streamChat({ userId, payload, signal, onEvent, limits }) {
    const config = getChatbotConfig();
    if (!config.enabled) return { started: false, reason: chatAiErrors.CHATBOT_OFFLINE.code };

    const controller = new AbortController();
    const stop = () => controller.abort();
    signal?.addEventListener('abort', stop);
    const deadline = createChatDeadline(stop, limits);
    let started = false;

    // try/catch có chủ ý: lỗi mạng / quá giờ có cách xử lý tiếp là chế độ cơ bản (hoặc lưu phần đã có)
    try {
      const response = await this.#post(config, userId, payload, controller.signal);
      // Laptop vừa đáp lại thì bản nhớ "đang tắt" đã cũ: bỏ đi để lần hỏi trạng thái kế tiếp (trang hỏi lại ngay khi nhận `mode` "ai") gọi /health.
      // Không tự ghi là trực tuyến: chatbot phát `mode` trước khi đụng tới Postgres, Qdrant; hai thứ đó hỏng thì chỉ /health biết
      if (!this.#health?.online) this.#health = null;
      if (!response.ok) return this.#refused(response.status);

      for await (const { event, data } of readSse(this.#watchedBody(response.body, controller.signal, deadline))) {
        started = true;
        deadline.onEvent(event, event === 'token' && hasText(data));
        onEvent(event, data);
        // Không chờ laptop đóng kết nối: câu trả lời đã đủ mà kết nối đứt sau đó thì không phải dở dang
        if (LAST_EVENTS.has(event)) break;
      }
      return started ? { started, interrupted: false } : this.#offline('stream rỗng');
    } catch (err) {
      if (started) return { started, interrupted: true };
      // Người dùng đóng tab trước khi laptop trả lời: không phải laptop tắt
      if (signal?.aborted) return { started, reason: CLIENT_CLOSED };
      return this.#offline(err.name);
    } finally {
      deadline.clear();
      signal?.removeEventListener('abort', stop);
    }
  }

  // Mỗi chunk (kể cả dòng `: ping`) tính lại hạn im lặng. Nối lại signal ở đây vì fetch chỉ giữ tham chiếu yếu tới nó:
  // sau một lượt dọn bộ nhớ, abort không còn ngắt được body và lượt chat treo mãi
  #watchedBody(body, signal, deadline) {
    const watch = new TransformStream({
      transform(chunk, stream) {
        deadline.onByte();
        stream.enqueue(chunk);
      },
    });
    return body.pipeThrough(watch, { signal });
  }

  async #post(config, userId, payload, signal) {
    const body = JSON.stringify(payload);
    return fetch(`${config.url}/v1/chat`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', accept: 'text/event-stream', ...this.#signedHeaders(config.key, userId, body) },
      body,
      signal,
      // Không theo redirect: chữ ký và user id không được đi sang host khác
      redirect: 'error',
    });
  }

  // Laptop kiểm: x-signature = hex HMAC-SHA256(key, `${timestamp}.${userId}.${sha256hex(body)}`), lệch > 60 s → 401
  #signedHeaders(key, userId, body) {
    const timestamp = String(Math.floor(Date.now() / 1000));
    const bodyDigest = createHash('sha256').update(body).digest('hex');
    const signature = createHmac('sha256', key).update(`${timestamp}.${userId}.${bodyDigest}`).digest('hex');

    return {
      'x-timestamp': timestamp,
      'x-user-id': userId,
      'x-signature': signature,
      // Gọi từ server thì ngrok không chèn trang cảnh báo, vẫn gửi cho chắc
      'ngrok-skip-browser-warning': 'true',
    };
  }

  async #refreshHealth(config, now) {
    const health = await this.#fetchHealth(config);
    this.#remember(health, now);
    return health;
  }

  // Có ký thì laptop làm ấm model ngay (có người vừa mở /chat); gọi không ký vẫn trả lời nhưng không làm ấm
  async #fetchHealth(config) {
    try {
      const response = await fetch(`${config.url}/health`, {
        headers: this.#signedHeaders(config.key, HEALTH_CALLER, ''),
        signal: AbortSignal.timeout(CHAT_AI_HEALTH_TIMEOUT_MS),
        redirect: 'error',
      });
      if (!response.ok) return OFFLINE;

      const json = await response.json();
      const queueLength = Number.isInteger(json?.queueLength) ? json.queueLength : 0;
      return { online: json?.ok === true, queueLength };
    } catch {
      return OFFLINE;
    }
  }

  // 503 = hàng đợi đầy (laptop vẫn sống); mã khác (401 chữ ký, 5xx) coi như laptop không dùng được
  #refused(status) {
    if (status === HTTP_QUEUE_FULL) return { started: false, reason: chatAiErrors.CHATBOT_QUEUE_FULL.code };
    return this.#offline(`HTTP ${status}`);
  }

  // Lỗi kết nối khi gửi tin cũng ghi bản nhớ "đang tắt": trong 60 s lần hỏi trạng thái không gọi lại /health. Lượt hỏi của người đã bật AI
  // thì vẫn thử laptop, đáp lại được thì streamChat bỏ bản nhớ này
  #offline(detail) {
    console.warn(`[Chatbot] không gọi được laptop (${detail}), dùng chế độ cơ bản`);
    this.#remember(OFFLINE, Date.now());
    return { started: false, reason: chatAiErrors.CHATBOT_OFFLINE.code };
  }

  #remember(health, now) {
    this.#health = health;
    this.#checkedAt = now;
  }
}

export default new ChatbotClient();
