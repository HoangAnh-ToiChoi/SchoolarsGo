import test, { afterEach } from 'node:test';
import assert from 'node:assert/strict';

import { mockService, srcUrl } from './helpers/mockService.js';
import { CHAT_AI_CONSENT_VERSION, CHAT_AI_HISTORY_CHARS } from '~/constants/chat.js';
import { chatAi as chatAiErrors, scholarship as scholarshipErrors } from '~/constants/errors.js';
import { chatAiConsentSchema, chatAiMessageSchema } from '~/validations/chat/chatAi.validation.js';

const modelRef = mockService(srcUrl('models/chat/chatAi.model.js'));
const clientRef = mockService(srcUrl('services/chat/chatbotClient.service.js'));
const { default: chatAiService } = await import('~/services/chat/chatAi.service.js');

const USER = '11111111-1111-4111-8111-111111111111';
const OTHER = '22222222-2222-4222-8222-222222222222';
const CONV = '33333333-3333-4333-8333-333333333333';
const SCH = '44444444-4444-4444-8444-444444444444';
const CONSENTED = { chat_consent_at: '2026-12-21T00:00:00Z', chat_consent_version: CHAT_AI_CONSENT_VERSION, chat_share_questions: false };

// Lượt thành công giữ chỗ "đang chạy" tới khi chatAiTurn gọi endTurn: test tự giải phóng
afterEach(() => {
  chatAiService.endTurn(USER);
  chatAiService.endTurn(OTHER);
});

const rejectsWith = (promise, error) => assert.rejects(promise, { statusCode: error.statusCode, code: error.code });

// Model giả có trạng thái: hội thoại thuộc về USER, tin nhắn lưu lại để kiểm
function fakeModel({ consent = CONSENTED, conversations = [{ id: CONV, user_id: USER, title: 't', scholarship_id: null }], recent = [], profile = null, scholarships = [SCH], saved = [], aiAnswers = 0 } = {}) {
  const inserted = [];
  const created = [];
  const own = (id, userId) => conversations.find(c => c.id === id && c.user_id === userId) ?? null;
  modelRef.current = {
    findConsent: async () => consent,
    saveConsent: async (userId, fields) => ({ ...fields }),
    findChatProfile: async () => profile,
    countAiAnswers: async () => aiAnswers,
    scholarshipExists: async id => scholarships.includes(id),
    findConversations: async userId => conversations.filter(c => c.user_id === userId),
    findConversation: async (id, userId) => own(id, userId),
    findMessages: async (id, userId) => (own(id, userId) ? [{ id: 'm2', role: 'assistant', content: 'đáp' }, { id: 'm1', role: 'user', content: 'hi' }] : []),
    findRecentMessages: async () => [...recent],
    findUserMessageByClientId: async (userId, clientId, conversationId) =>
      saved.find(m => m.user_id === userId && m.client_message_id === clientId && (!conversationId || m.conversation_id === conversationId)) ?? null,
    createConversation: async row => {
      created.push(row);
      return { id: 'new-conv', scholarship_id: row.scholarshipId ?? null };
    },
    deleteConversation: async (id, userId) => (own(id, userId) ? 1 : 0),
    insertMessage: async row => {
      inserted.push(row);
      return { id: 'msg' };
    },
  };
  return { inserted, created };
}

test('getStatus: gộp trạng thái laptop và đồng ý của người dùng', async () => {
  fakeModel();
  clientRef.current = { getStatus: async () => ({ online: true, queueLength: 2 }) };

  const status = await chatAiService.getStatus(USER);

  assert.deepEqual(status, {
    online: true,
    queueLength: 2,
    consent: { chat: true, shareQuestions: false, version: CHAT_AI_CONSENT_VERSION, consentedAt: '2026-12-21T00:00:00Z' },
  });
});

test('getStatus: chưa có dòng profiles thì coi như chưa đồng ý', async () => {
  fakeModel({ consent: null });
  clientRef.current = { getStatus: async () => ({ online: false, queueLength: 0 }) };

  const status = await chatAiService.getStatus(USER);

  assert.equal(status.consent.chat, false);
  assert.equal(status.online, false);
});

test('setConsent: lưu thời điểm + phiên bản hiện hành + ô chia sẻ câu hỏi', async () => {
  fakeModel();
  const consent = await chatAiService.setConsent(USER, { chat: true, shareQuestions: true });

  assert.equal(consent.chat, true);
  assert.equal(consent.shareQuestions, true);
  assert.equal(consent.version, CHAT_AI_CONSENT_VERSION);
});

test('chatAiConsentSchema: chat là boolean (false = rút lại), shareQuestions bắt buộc', () => {
  assert.equal(chatAiConsentSchema.safeParse({ chat: 'yes', shareQuestions: true }).success, false);
  assert.equal(chatAiConsentSchema.safeParse({ chat: false, shareQuestions: false }).success, true);
  assert.equal(chatAiConsentSchema.safeParse({ chat: true }).success, false);
  assert.equal(chatAiConsentSchema.safeParse({ chat: true, shareQuestions: false }).success, true);
});

test('chatAiMessageSchema: tin rỗng, quá dài, id sai thì 400; null được chấp nhận', () => {
  assert.equal(chatAiMessageSchema.safeParse({ message: '   ' }).success, false);
  assert.equal(chatAiMessageSchema.safeParse({ message: 'a'.repeat(2001) }).success, false);
  assert.equal(chatAiMessageSchema.safeParse({ message: 'hi', conversationId: 'abc' }).success, false);
  assert.equal(chatAiMessageSchema.safeParse({ message: 'hi', conversationId: null, scholarshipId: null }).success, true);
});

test('listConversations / getConversation: chỉ thấy hội thoại của mình, của người khác → 404', async () => {
  fakeModel();

  assert.equal((await chatAiService.listConversations(USER)).length, 1);
  assert.equal((await chatAiService.listConversations(OTHER)).length, 0);
  const conversation = await chatAiService.getConversation(USER, CONV);
  // Model trả mới trước, service đảo lại thành cũ trước
  assert.deepEqual(conversation.messages.map(m => m.id), ['m1', 'm2']);
  await rejectsWith(chatAiService.getConversation(OTHER, CONV), chatAiErrors.CONVERSATION_NOT_FOUND);
});

test('deleteConversation: xóa của mình được, không thấy → 404', async () => {
  fakeModel();

  assert.deepEqual(await chatAiService.deleteConversation(USER, CONV), { deleted: true });
  await rejectsWith(chatAiService.deleteConversation(OTHER, CONV), chatAiErrors.CONVERSATION_NOT_FOUND);
});

test('startTurn: chưa đồng ý vẫn hỏi được (chế độ cơ bản): lưu câu hỏi, không lấy hồ sơ', async () => {
  const { inserted } = fakeModel({ consent: { chat_consent_at: null } });
  let profileRead = false;
  modelRef.current.findChatProfile = async () => {
    profileRead = true;
    return { gpa: 3 };
  };

  const turn = await chatAiService.startTurn(USER, { message: 'hi' });

  assert.equal(turn.consented, false);
  assert.equal(turn.profile, null);
  assert.equal(profileRead, false);
  assert.equal(inserted.length, 1);
});

test('startTurn: đủ 60 câu trả lời AI trong 24 giờ thì đánh dấu hết lượt, đếm đúng người và đúng khoảng thời gian', async () => {
  fakeModel({ aiAnswers: 59 });
  assert.equal((await chatAiService.startTurn(USER, { message: 'hi' })).overDailyLimit, false);
  chatAiService.endTurn(USER);

  fakeModel();
  let counted;
  modelRef.current.countAiAnswers = async (userId, since) => {
    counted = { userId, hours: (Date.now() - Date.parse(since)) / 3_600_000 };
    return 60;
  };
  assert.equal((await chatAiService.startTurn(USER, { message: 'hi' })).overDailyLimit, true);
  assert.equal(counted.userId, USER);
  assert.equal(Math.round(counted.hours), 24);
});

test('startTurn: đã đồng ý → consented true, có hồ sơ rút gọn', async () => {
  fakeModel();
  const turn = await chatAiService.startTurn(USER, { conversationId: CONV, message: 'hi' });
  assert.equal(turn.consented, true);
  assert.equal(Object.keys(turn.profile).length, 11);
});

test('startTurn: hội thoại của người khác → 404', async () => {
  fakeModel();
  await rejectsWith(chatAiService.startTurn(OTHER, { conversationId: CONV, message: 'hi' }), chatAiErrors.CONVERSATION_NOT_FOUND);
});

test('startTurn: hội thoại mới gắn học bổng không tồn tại → 404', async () => {
  fakeModel({ scholarships: [] });
  await rejectsWith(chatAiService.startTurn(USER, { scholarshipId: SCH, message: 'hi' }), scholarshipErrors.NOT_EXISTS);
});

test('startTurn: hội thoại mới lấy tiêu đề từ câu hỏi, gắn học bổng, lưu câu hỏi', async () => {
  const { inserted, created } = fakeModel();

  const turn = await chatAiService.startTurn(USER, { scholarshipId: SCH, message: 'Học bổng này cần IELTS bao nhiêu?' });

  assert.equal(turn.conversationId, 'new-conv');
  assert.equal(turn.scholarshipId, SCH);
  assert.deepEqual(created[0], { userId: USER, title: 'Học bổng này cần IELTS bao nhiêu?', scholarshipId: SCH });
  assert.deepEqual(inserted[0], { conversation_id: 'new-conv', user_id: USER, role: 'user', content: 'Học bổng này cần IELTS bao nhiêu?' });
});

test('startTurn: lịch sử cũ trước, cắt độ dài, lượt trợ lý kèm nguồn (title + scholarshipId)', async () => {
  const recent = [
    { role: 'assistant', content: 'x'.repeat(5000), sources: [{ n: 1, title: 'Chevening', url: '/scholarships/c', kind: 'scholarship', scholarshipId: SCH }] },
    { role: 'user', content: 'Chevening là gì?', sources: [] },
  ];
  fakeModel({ recent });

  const turn = await chatAiService.startTurn(USER, { conversationId: CONV, message: 'Cái đó cần IELTS bao nhiêu?' });

  assert.deepEqual(turn.history[0], { role: 'user', content: 'Chevening là gì?' });
  assert.equal(turn.history[1].content.length, CHAT_AI_HISTORY_CHARS);
  assert.deepEqual(turn.history[1].sources, [{ title: 'Chevening', scholarshipId: SCH }]);
});

test('startTurn: hồ sơ rút gọn đúng 11 trường, GPA ngoài 0–4 thành null, chứng chỉ chỉ type + score', async () => {
  const profile = {
    gpa: '8.5', gpa_scale: '4.0', english_level: 'IELTS 7.0', target_country: 'UK', target_major: null,
    target_degree: 'Master', target_intake: 2027, current_degree: 'Bachelor', major: 'Economics', nationality: 'VN',
    certificates: [{ type: 'ielts', score: 7 }, { type: 'jlpt', level: 'N2' }],
  };
  fakeModel({ profile });

  const { profile: sent } = await chatAiService.startTurn(USER, { conversationId: CONV, message: 'hi' });

  assert.equal(Object.keys(sent).length, 11);
  assert.equal(sent.gpa, null);
  assert.equal(sent.target_intake, '2027');
  assert.deepEqual(sent.certificates, [{ type: 'ielts', score: 7 }, { type: 'jlpt', score: null }]);
  assert.equal('bio' in sent || 'full_name' in sent || 'experience' in sent, false);
});

test('startTurn: chưa có hồ sơ thì gửi hồ sơ rỗng (mọi trường null)', async () => {
  fakeModel({ profile: null });

  const { profile: sent } = await chatAiService.startTurn(USER, { conversationId: CONV, message: 'hi' });

  assert.equal(sent.gpa, null);
  assert.deepEqual(sent.certificates, []);
  assert.equal(sent.nationality, null);
});

test('setConsent: chat false rút lại đồng ý, tắt luôn chia sẻ câu hỏi', async () => {
  fakeModel();
  const consent = await chatAiService.setConsent(USER, { chat: false, shareQuestions: true });
  assert.deepEqual(consent, { chat: false, shareQuestions: false, version: null, consentedAt: null });
});

test('startTurn: đồng ý phiên bản cũ → chế độ cơ bản (consented false), không 403', async () => {
  fakeModel({ consent: { ...CONSENTED, chat_consent_version: '2026-12-21' } });
  const turn = await chatAiService.startTurn(USER, { message: 'hi' });
  assert.equal(turn.consented, false);
});

test('startTurn: đang có lượt chạy → 429; lỗi chuẩn bị lượt thì không giữ chỗ', async () => {
  fakeModel();
  await chatAiService.startTurn(USER, { conversationId: CONV, message: 'một' });
  await rejectsWith(chatAiService.startTurn(USER, { conversationId: CONV, message: 'hai' }), chatAiErrors.TURN_IN_PROGRESS);
  chatAiService.endTurn(USER);

  await rejectsWith(chatAiService.startTurn(USER, { conversationId: 'khong-co', message: 'hi' }), chatAiErrors.CONVERSATION_NOT_FOUND);
  const turn = await chatAiService.startTurn(USER, { conversationId: CONV, message: 'ba' });
  assert.equal(turn.message, 'ba');
});

const CLIENT_ID = '55555555-5555-4555-8555-555555555555';
const OTHER_CLIENT_ID = '66666666-6666-4666-8666-666666666666';

test('chatAiMessageSchema: clientMessageId tùy chọn, phải là uuid', () => {
  assert.equal(chatAiMessageSchema.safeParse({ message: 'hi', clientMessageId: CLIENT_ID }).success, true);
  assert.equal(chatAiMessageSchema.safeParse({ message: 'hi', clientMessageId: null }).success, true);
  assert.equal(chatAiMessageSchema.safeParse({ message: 'hi', clientMessageId: 'abc' }).success, false);
});

test('startTurn: lần đầu có clientMessageId thì lưu câu hỏi kèm khóa', async () => {
  const { inserted } = fakeModel();

  await chatAiService.startTurn(USER, { conversationId: CONV, message: 'hi', clientMessageId: CLIENT_ID });

  assert.deepEqual(inserted[0], { conversation_id: CONV, user_id: USER, role: 'user', content: 'hi', client_message_id: CLIENT_ID });
});

test('startTurn: thử lại cùng clientMessageId không lưu lại câu hỏi, lịch sử bỏ bản trùng và câu trả lời dở', async () => {
  const saved = [{ id: 'q2', conversation_id: CONV, user_id: USER, client_message_id: CLIENT_ID }];
  // Mới trước: câu trả lời dở của lần trước, câu hỏi đã lưu, rồi lượt cũ
  const recent = [
    { id: 'a2', role: 'assistant', content: 'dở', sources: [] },
    { id: 'q2', role: 'user', content: 'Cái đó cần IELTS bao nhiêu?', sources: [] },
    { id: 'a1', role: 'assistant', content: 'Chevening là học bổng của UK', sources: [] },
    { id: 'q1', role: 'user', content: 'Chevening là gì?', sources: [] },
  ];
  const { inserted } = fakeModel({ saved, recent });

  const turn = await chatAiService.startTurn(USER, { conversationId: CONV, message: 'Cái đó cần IELTS bao nhiêu?', clientMessageId: CLIENT_ID });

  assert.equal(inserted.length, 0);
  assert.deepEqual(turn.history.map(t => t.content), ['Chevening là gì?', 'Chevening là học bổng của UK']);
});

test('startTurn: khác clientMessageId thì vẫn lưu câu hỏi mới', async () => {
  const saved = [{ id: 'q2', conversation_id: CONV, user_id: USER, client_message_id: CLIENT_ID }];
  const { inserted } = fakeModel({ saved });

  await chatAiService.startTurn(USER, { conversationId: CONV, message: 'hi', clientMessageId: OTHER_CLIENT_ID });

  assert.equal(inserted.length, 1);
  assert.equal(inserted[0].client_message_id, OTHER_CLIENT_ID);
});

test('startTurn: hội thoại mới lỗi trước khi FE nhận conversationId, thử lại dùng lại hội thoại đã tạo', async () => {
  const saved = [{ id: 'q1', conversation_id: CONV, user_id: USER, client_message_id: CLIENT_ID }];
  const { inserted, created } = fakeModel({ saved });

  const turn = await chatAiService.startTurn(USER, { conversationId: null, message: 'hi', clientMessageId: CLIENT_ID });

  assert.equal(turn.conversationId, CONV);
  assert.equal(created.length, 0);
  assert.equal(inserted.length, 0);
});

test('startTurn: clientMessageId của người khác không được dùng lại (tạo hội thoại mới)', async () => {
  const saved = [{ id: 'q1', conversation_id: CONV, user_id: USER, client_message_id: CLIENT_ID }];
  const { inserted, created } = fakeModel({ saved });

  const turn = await chatAiService.startTurn(OTHER, { message: 'hi', clientMessageId: CLIENT_ID });

  assert.equal(turn.conversationId, 'new-conv');
  assert.equal(created.length, 1);
  assert.equal(inserted.length, 1);
});

test('startTurn: emoji nằm đúng chỗ cắt tiêu đề (ký tự 80) → bỏ cả emoji, không để lại nửa ký tự', async () => {
  const { created } = fakeModel();

  await chatAiService.startTurn(USER, { message: `${'a'.repeat(79)}😀 học bổng` });

  assert.equal(created[0].title, 'a'.repeat(79));
  assert.equal(created[0].title.isWellFormed(), true);
});

test('startTurn: emoji ở chỗ cắt nội dung lịch sử và tên nguồn cũng không bị cắt đôi', async () => {
  const content = `${'b'.repeat(CHAT_AI_HISTORY_CHARS - 1)}😀`;
  const title = `${'c'.repeat(199)}😀`;
  fakeModel({ recent: [{ id: 'm1', role: 'assistant', content, sources: [{ title, scholarshipId: null }] }] });

  const turn = await chatAiService.startTurn(USER, { conversationId: CONV, message: 'x' });

  assert.equal(turn.history[0].content.isWellFormed(), true);
  assert.equal(turn.history[0].sources[0].title, 'c'.repeat(199));
});
