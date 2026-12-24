// /api/chatAi/** giả mà test tự phát từng sự kiện SSE: giữ lượt đang chạy, đứt kết nối, trả lời hỏng. Gọi sau installMockApi.
const CREATED = '2026-12-23T03:00:00.000Z';
const CONSENT = { chat: true, shareQuestions: false, version: '2026-12-22', consentedAt: CREATED };

function toMessage(id, role, content, extra = {}) {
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

/** `conversations` sửa được trong test (vd. thêm hội thoại vừa tạo); `consent` thay cho trạng thái đã đồng ý. */
export async function installStreamChatApi(page, { conversations = [], consent = CONSENT } = {}) {
  await page.addInitScript(interceptFetch);
  await page.route('**/api/chatAi/**', async function handleChatRoute(route) {
    const { pathname } = new URL(route.request().url());
    const json = (data, status = 200) =>
      route.fulfill({ status, contentType: 'application/json', body: JSON.stringify({ success: status < 400, data }) });

    if (pathname.endsWith('/status')) return json({ online: true, queueLength: 0, consent });
    if (pathname.endsWith('/conversations')) return json(conversations.map((item) => ({ ...item, messages: undefined })));
    const found = conversations.find((item) => pathname.endsWith(`/${item.id}`));
    return found ? json(found) : json(null, 404);
  });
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
