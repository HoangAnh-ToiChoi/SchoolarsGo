import test from 'node:test';
import assert from 'node:assert/strict';

import { splitAnswerText } from '~/pages/chat/helpers/splitAnswerText';

const SOURCES = [{ n: 1 }, { n: 2 }];

test('[n] có nguồn → đoạn bấm được, kể cả trong chữ đậm và khi đứng sát nhau', () => {
  assert.deepEqual(splitAnswerText('Hạn **31/01/2027 [1]**. Xem thêm [1][2]', SOURCES), [
    { text: 'Hạn ', bold: false, source: null, href: null },
    { text: '31/01/2027 ', bold: true, source: null, href: null },
    { text: '[1]', bold: true, source: 1, href: null },
    { text: '. Xem thêm ', bold: false, source: null, href: null },
    { text: '[1]', bold: false, source: 1, href: null },
    { text: '[2]', bold: false, source: 2, href: null },
  ]);
});

test('[n] không có nguồn, hoặc nguồn chưa tới (đang trả lời) → giữ là chữ', () => {
  assert.deepEqual(splitAnswerText('Ý [7]', SOURCES).map((part) => part.source), [null, null]);
  assert.deepEqual(splitAnswerText('Ý [1]').map((part) => part.source), [null, null]);
  assert.deepEqual(splitAnswerText('', SOURCES), []);
});

test('link của trang nguồn → bấm được, dấu câu phía sau ở lại trong câu; link khác vẫn là chữ', () => {
  const sources = [{ n: 1, officialUrl: 'https://www.uni.example/award' }];
  const text = 'Xem https://www.uni.example/award. Đừng vào https://other.example/x nhé [1]';
  assert.deepEqual(splitAnswerText(text, sources), [
    { text: 'Xem ', bold: false, source: null, href: null },
    { text: 'uni.example', bold: false, source: null, href: 'https://www.uni.example/award' },
    { text: '. Đừng vào ', bold: false, source: null, href: null },
    { text: 'https://other.example/x', bold: false, source: null, href: null },
    { text: ' nhé ', bold: false, source: null, href: null },
    { text: '[1]', bold: false, source: 1, href: null },
  ]);
});

test('link có ngoặc tròn → giữ đủ cặp ngoặc; ngoặc của câu văn bao quanh link không dính vào link', () => {
  const sources = [{ n: 1, url: 'https://uni.example' }];
  const getLinks = (text) => splitAnswerText(text, sources).map((part) => part.href).filter(Boolean);

  assert.deepEqual(getLinks('Xem https://uni.example/Award_(UK).'), ['https://uni.example/Award_(UK)']);
  assert.deepEqual(getLinks('Xem https://uni.example/a_(b)/c nhé'), ['https://uni.example/a_(b)/c']);
  assert.deepEqual(getLinks('(xem https://uni.example/a)'), ['https://uni.example/a']);
  assert.deepEqual(getLinks('(xem https://uni.example/Award_(UK))'), ['https://uni.example/Award_(UK)']);
});
