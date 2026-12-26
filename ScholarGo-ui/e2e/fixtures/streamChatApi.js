// /api/chatAi/** giả mà test tự phát từng sự kiện SSE: giữ lượt đang chạy, đứt kết nối, trả lời hỏng. Gọi sau installMockApi.
const CREATED = '2026-12-23T03:00:00.000Z';
const CONSENT = { chat: true, shareQuestions: false, version: '2026-12-22', consentedAt: CREATED };

export function toMessage(id, role, content, extra = {}) {
  const mode = role === 'user' ? null : 'ai';
  return { id, client_message_id: null, role, content, sources: [], mode, incomplete: false, created_at: CREATED, ...extra };
}

/** Hội thoại đã lưu gồm một câu hỏi và một câu trả lời. */
export function toConversation(id, title, { question, answer, sources = [] }) {
  const messages = [toMessage(`${id}-q`, 'user', question), toMessage(`${id}-a`, 'assistant', answer, { sources })];
  return { id, title, scholarship_id: null, created_at: CREATED, updated_at: CREATED, messages };
}

// Chạy trong trang: thay fetch của POST /chatAi/messages bằng luồng do test điều khiển qua window.chatTurns
function interceptFetch() {
  const realFetch = window.fetch;
  const encoder = new TextEncoder();
  window.chatTurns = [];
  window.fetch = function fetchWithChatTurns(url, init) {
    if (!String(url).includes('/chatAi/messages')) return realFetch(url, init);

    const turn = { body: JSON.parse(init.body), aborted: false };
    const stream = new ReadableStream({
      start(controller) {
        turn.controller = controller;
      },
    });
    turn.send = (events) => events.forEach(([event, data]) => turn.controller.enqueue(encoder.encode(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`)));
    init.signal.addEventListener('abort', () => {
      turn.aborted = true;
      turn.controller.error(new DOMException('aborted', 'AbortError'));
    });
    window.chatTurns.push(turn);
    return Promise.resolve(new Response(stream, { status: 200, headers: { 'Content-Type': 'text/event-stream' } }));
  };
}

/** Cổng giữ một response: trả từ `replyTo`, gọi `open()` khi muốn response về; `sent` xong khi response đã tới trang. */
export function createGate() {
  let open;
  let markSent;
  const hold = new Promise((resolve) => {
    open = resolve;
  });
  const sent = new Promise((resolve) => {
    markSent = resolve;
  });
  return { hold, open, sent, markSent };
}

/**
 * `conversations` sửa được trong test (vd. thêm hội thoại vừa tạo); `consent` thay cho trạng thái đã đồng ý.
 * `replyTo(id, index)` quyết định lần GET thứ `index` (từ 0) của hội thoại `id`: một cổng của `createGate()` giữ response tới khi cổng mở, nội
 * dung là bản đọc lúc request tới (như server đọc DB trước khi lượt mới được lưu); thêm `status` thì trả mã lỗi đó. Không trả gì thì trả lời ngay như cũ.
 * `listGate`: một cổng của `createGate()` giữ response của danh sách hội thoại tới khi cổng mở.
 * `statusReply(index)`, `listReply(index)`: trả lời lần GET trạng thái / danh sách thứ `index` (từ 0). `{ status: 500 }` = trả mã lỗi đó; với
 * trạng thái thì các trường khác đè lên bản mặc định, vd. `{ online: false }` là production chưa có chatbot.
 * Trả về `{ conversationGets, counts }`: id hội thoại của từng lần GET theo thứ tự request tới, và số lần GET trạng thái, danh sách.
 */
export async function installStreamChatApi(page, options = {}) {
  const { conversations = [], consent = CONSENT, replyTo = () => null, listGate = null, statusReply = () => null, listReply = () => null } = options;
  const conversationGets = [];
  const counts = { status: 0, list: 0 };
  await page.addInitScript(interceptFetch);
  await page.route('**/api/chatAi/**', async function handleChatRoute(route) {
    const { pathname } = new URL(route.request().url());
    const json = (data, status = 200) =>
      route.fulfill({ status, contentType: 'application/json', body: JSON.stringify({ success: status < 400, data }) });

    if (pathname.endsWith('/status')) {
      const { status, ...extra } = statusReply(counts.status++) ?? {};
      return status ? json(null, status) : json({ online: true, queueLength: 0, consent, ...extra });
    }
    if (pathname.endsWith('/conversations')) {
      const { status } = listReply(counts.list++) ?? {};
      if (listGate) await listGate.hold;
      return status ? json(null, status) : json(conversations.map((item) => ({ ...item, messages: undefined })));
    }
    const found = conversations.find((item) => pathname.endsWith(`/${item.id}`));
    if (!found || route.request().method() !== 'GET') return found ? json(found) : json(null, 404);

    const index = conversationGets.filter((id) => id === found.id).length;
    conversationGets.push(found.id);
    const reply = replyTo(found.id, index) ?? {};
    const readAtArrival = structuredClone(found);
    if (reply.hold) await reply.hold;
    await (reply.status ? json(null, reply.status) : json(readAtArrival));
    reply.markSent?.();
  });
  return { conversationGets, counts };
}

/** Gửi câu hỏi, chờ tới khi lượt thứ `index` (từ 0) mở luồng. */
export async function ask(page, question, index) {
  await page.getByRole('textbox', { name: 'Câu hỏi cho trợ lý' }).fill(question);
  await page.keyboard.press('Enter');
  await waitForTurn(page, index);
}

export async function waitForTurn(page, index) {
  await page.waitForFunction((count) => window.chatTurns.length > count, index);
}

/** Phát sự kiện vào lượt `index`. `end`: 'close' = xong bình thường, 'drop' = đứt kết nối, bỏ trống = còn chạy. */
export async function sendEvents(page, index, events, end) {
  await page.evaluate(
    ([at, list, how]) => {
      const turn = window.chatTurns[at];
      turn.send(list);
      if (how === 'close') turn.controller.close();
      // Chờ một nhịp cho trang đọc hết sự kiện: error() bỏ mọi thứ còn trong hàng đợi của luồng
      if (how === 'drop') setTimeout(() => turn.controller.error(new TypeError('network error')), 50);
    },
    [index, events, end]
  );
}
