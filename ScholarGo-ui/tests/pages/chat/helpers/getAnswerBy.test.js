import test from 'node:test';
import assert from 'node:assert/strict';

import { getAnswerBy } from '~/pages/chat/helpers/getAnswerBy';

test('chatbot báo ai viết thì theo đúng lời báo, kể cả khi phân loại câu hỏi là câu chào', () => {
  assert.equal(getAnswerBy({ answerBy: 'llm' }, 'rag'), 'llm');
  assert.equal(getAnswerBy({ answerBy: 'code' }, 'sql'), 'code');
  assert.equal(getAnswerBy({ answerBy: 'canned' }, 'greeting'), 'canned');
  assert.equal(getAnswerBy({ answerBy: 'llm' }, 'greeting'), 'llm');
});

test('chatbot bản cũ không báo: chỉ câu chào và câu ngoài phạm vi chắc chắn là câu soạn sẵn, loại khác là chưa rõ', () => {
  [{}, { answerBy: null }, { answerBy: undefined }].forEach((chatbot) => {
    assert.equal(getAnswerBy(chatbot, 'greeting'), 'canned');
    assert.equal(getAnswerBy(chatbot, 'outOfScope'), 'canned');
    ['sql', 'rag', 'hybrid', null, undefined, 'constructor'].forEach((intent) => assert.equal(getAnswerBy(chatbot, intent), null));
  });
  assert.equal(getAnswerBy(null, 'greeting'), 'canned');
  assert.equal(getAnswerBy(undefined, 'rag'), null);
});

test('giá trị lạ → chưa rõ (null), không suy từ phân loại câu hỏi', () => {
  ['cache', 'LLM', '', 'constructor', 'toString', 7, true, {}, ['llm']].forEach((answerBy) => {
    assert.equal(getAnswerBy({ answerBy }, 'greeting'), null);
    assert.equal(getAnswerBy({ answerBy }, 'rag'), null);
  });
});
