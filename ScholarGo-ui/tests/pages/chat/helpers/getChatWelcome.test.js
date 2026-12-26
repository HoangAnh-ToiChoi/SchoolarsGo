import test from 'node:test';
import assert from 'node:assert/strict';

import { getChatWelcome } from '~/pages/chat/helpers/getChatWelcome';

const AI = { isConsented: true, isBasic: false, canEnable: false };
const NOT_ENABLED = { isConsented: false, isBasic: true, canEnable: true };
const OFFLINE = { isConsented: false, isBasic: true, canEnable: false };
const scholarship = { title: 'Chevening Scholarship' };

test('chế độ AI: hứa trả lời có số nguồn, gợi ý câu hỏi tự do', () => {
  const welcome = getChatWelcome({ mode: AI });
  assert.match(welcome.description, /số nguồn \[n\]/);
  assert.ok(welcome.questions.includes('Viết bài luận xin học bổng cần chuẩn bị gì?'));
});

test('chưa đồng ý: chế độ cơ bản, có mời bật trợ lý AI', () => {
  const { description } = getChatWelcome({ mode: NOT_ENABLED });
  assert.match(description, /Bật trợ lý AI/);
  assert.doesNotMatch(description, /đang tắt/);
});

test('trợ lý tắt: nói rõ đang tắt, không mời bật, không hứa có nguồn', () => {
  for (const about of [undefined, scholarship]) {
    const { description } = getChatWelcome({ mode: OFFLINE, scholarship: about });
    assert.match(description, /^Trợ lý AI đang tắt/);
    assert.doesNotMatch(description, /Bật trợ lý|nguồn/);
  }
});

test('gợi ý ở chế độ cơ bản chỉ gồm câu tra cứu được: không có bài luận, giấy tờ', () => {
  for (const mode of [NOT_ENABLED, OFFLINE]) {
    for (const about of [undefined, scholarship]) {
      const { questions } = getChatWelcome({ mode, scholarship: about });
      assert.ok(questions.length >= 2);
      questions.forEach((question) => assert.doesNotMatch(question, /bài luận|giấy tờ|đủ điều kiện/i));
    }
  }
});

test('hỏi riêng một học bổng: tiêu đề nêu tên, gợi ý về chính học bổng đó ở cả hai chế độ', () => {
  for (const mode of [AI, NOT_ENABLED, OFFLINE]) {
    const welcome = getChatWelcome({ mode, scholarship });
    assert.equal(welcome.title, 'Hỏi về Chevening Scholarship');
    assert.notDeepEqual(welcome.questions, getChatWelcome({ mode }).questions);
  }
});
