import test from 'node:test';
import assert from 'node:assert/strict';

import { splitAnswerText } from '~/pages/chat/helpers/splitAnswerText';

const SOURCES = [{ n: 1 }, { n: 2 }];

test('[n] có nguồn → đoạn bấm được, kể cả trong chữ đậm và khi đứng sát nhau', () => {
  assert.deepEqual(splitAnswerText('Hạn **31/01/2027 [1]**. Xem thêm [1][2]', SOURCES), [
    { text: 'Hạn ', bold: false, source: null },
    { text: '31/01/2027 ', bold: true, source: null },
    { text: '[1]', bold: true, source: 1 },
    { text: '. Xem thêm ', bold: false, source: null },
    { text: '[1]', bold: false, source: 1 },
    { text: '[2]', bold: false, source: 2 },
  ]);
});

test('[n] không có nguồn, hoặc nguồn chưa tới (đang trả lời) → giữ là chữ', () => {
  assert.deepEqual(splitAnswerText('Ý [7]', SOURCES).map((part) => part.source), [null, null]);
  assert.deepEqual(splitAnswerText('Ý [1]').map((part) => part.source), [null, null]);
  assert.deepEqual(splitAnswerText('', SOURCES), []);
});
