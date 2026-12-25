// Giả lập /api/chatAi/** đúng hợp đồng SSE của Express (contracts/chat/sse.ai.txt). Gọi sau installMockApi:
// Playwright ưu tiên route đăng ký sau, nên các đường dẫn khác vẫn do mockApi trả lời.
const CONSENT = { chat: true, shareQuestions: false, version: '2026-12-22', consentedAt: '2026-12-22T00:00:00.000Z' };

const toSse = (events) => events.map(([event, data]) => `event: ${event}\ndata: ${JSON.stringify(data)}\n\n`).join('');

export async function installMockChatApi(page, { answer, sources }) {
  await page.route('**/api/chatAi/**', async function handleChatRoute(route) {
    const { pathname } = new URL(route.request().url());
    const json = (data) => route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ success: true, data }) });

    if (pathname.endsWith('/status')) return json({ online: true, queueLength: 0, consent: CONSENT });
    if (pathname.endsWith('/conversations')) return json([]);
    if (pathname.endsWith('/messages')) {
      const done = { conversationId: 'conv-1', intent: 'rag', messageId: 'msg-2' };
      const body = toSse([['mode', 'ai'], ['step', 'generate'], ['token', answer], ['sources', sources], ['done', done]]);
      return route.fulfill({ status: 200, contentType: 'text/event-stream; charset=utf-8', body });
    }
    const created = '2026-12-23T03:00:00.000Z';
    return json({
      id: 'conv-1',
      title: 'Hỏi học bổng',
      scholarship_id: null,
      created_at: created,
      updated_at: created,
      messages: [
        { id: 'msg-1', role: 'user', content: 'Học bổng nào còn mở?', sources: [], mode: null, incomplete: false, created_at: created },
        { id: 'msg-2', role: 'assistant', content: answer, sources, mode: 'ai', incomplete: false, created_at: created },
      ],
    });
  });
}
