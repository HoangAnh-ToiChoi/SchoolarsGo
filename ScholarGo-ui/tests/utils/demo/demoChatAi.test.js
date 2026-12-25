import { beforeEach, describe, it } from 'node:test';
import assert from 'node:assert/strict';

import { buildDemoChatTurn, demoChatAiResponse, resetDemoChatAi, streamDemoMessage } from '~/utils/demo/demoChatAi.js';

const consent = () => demoChatAiResponse('PUT', '/chatAi/consent', { chat: true, shareQuestions: false });
const conversations = () => demoChatAiResponse('GET', '/chatAi/conversations').data;

describe('demoChatAi', () => {
  beforeEach(resetDemoChatAi);

  it('đường dẫn khác → null; trạng thái ban đầu chưa đồng ý', () => {
    assert.equal(demoChatAiResponse('GET', '/saved'), null);
    const status = demoChatAiResponse('GET', '/chatAi/status').data;
    assert.equal(status.online, true);
    assert.equal(status.consent.chat, false);
  });

  it('đồng ý rồi rút lại: rút lại thì tắt luôn chia sẻ câu hỏi', () => {
    assert.equal(demoChatAiResponse('PUT', '/chatAi/consent', { chat: true, shareQuestions: true }).data.shareQuestions, true);
    const withdrawn = demoChatAiResponse('PUT', '/chatAi/consent', { chat: false, shareQuestions: true }).data;
    assert.deepEqual(withdrawn, { chat: false, shareQuestions: false, version: null, consentedAt: null });
  });

  it('chưa đồng ý → chế độ cơ bản: mode basic, không nguồn, vẫn lưu hội thoại', () => {
    const { events } = buildDemoChatTurn({ message: 'hi' });

    assert.deepEqual(events.map((e) => e.event), ['mode', 'token', 'done']);
    assert.deepEqual(events[0].data, { mode: 'basic', reason: 'noConsent' });
    assert.match(events[1].data, /minh họa/);
    assert.equal(events[2].data.intent, null);
    assert.equal(conversations().length, 1);
  });

  it('hội thoại mới: chuỗi sự kiện như Express, done kèm conversationId + messageId, lưu 2 tin', () => {
    consent();
    const { events } = buildDemoChatTurn({ message: 'Chevening cần gì?' });
    const names = events.map((e) => e.event);

    assert.equal(names[0], 'mode');
    assert.equal(events[0].data, 'ai');
    assert.deepEqual(names.slice(1, 5), ['step', 'step', 'step', 'step']);
    assert.deepEqual(names.slice(-2), ['sources', 'done']);
    const answer = events.filter((e) => e.event === 'token').map((e) => e.data).join('');
    assert.match(answer, /minh họa/);

    const done = events.at(-1).data;
    const detail = demoChatAiResponse('GET', `/chatAi/conversations/${done.conversationId}`).data;
    assert.equal(detail.title, 'Chevening cần gì?');
    assert.deepEqual(detail.messages.map((m) => m.role), ['user', 'assistant']);
    assert.equal(detail.messages[1].id, done.messageId);
    assert.equal(detail.messages[1].sources.length, 2);
  });

  it('không gửi sự kiện metrics: câu trả lời minh họa không có số đo thật nên trang không hiện bảng số đo', () => {
    const basic = buildDemoChatTurn({ message: 'hi' }).events;
    consent();
    const ai = buildDemoChatTurn({ message: 'Chevening cần gì?' }).events;

    assert.equal([...basic, ...ai].some((e) => e.event === 'metrics'), false);
  });

  it('thử lại cùng clientMessageId không lưu lại câu hỏi; hội thoại không có → 404; xóa được', () => {
    consent();
    const first = buildDemoChatTurn({ message: 'a', clientMessageId: 'k1' }).events.at(-1).data;
    buildDemoChatTurn({ conversationId: first.conversationId, message: 'a', clientMessageId: 'k1' });
    const url = `/chatAi/conversations/${first.conversationId}`;
    assert.deepEqual(demoChatAiResponse('GET', url).data.messages.map((m) => m.role), ['user', 'assistant', 'assistant']);

    assert.equal(buildDemoChatTurn({ conversationId: 'khong-co', message: 'a' }).status, 404);
    demoChatAiResponse('DELETE', url);
    assert.equal(demoChatAiResponse('GET', url).status, 404);
    assert.equal(conversations().length, 0);
  });

  it('streamDemoMessage: gọi onEvent theo thứ tự; hội thoại không có thì ném Error có code', async () => {
    await assert.rejects(streamDemoMessage({ body: { conversationId: 'khong-co', message: 'hi' }, onEvent: () => {} }), { status: 404 });
    consent();
    const received = [];
    await streamDemoMessage({ body: { message: 'hi' }, onEvent: (event) => received.push(event) });
    assert.equal(received[0], 'mode');
    assert.equal(received.at(-1), 'done');
  });
});
