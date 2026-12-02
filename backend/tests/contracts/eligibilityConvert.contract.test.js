import test from 'node:test';
import assert from 'node:assert/strict';

import { toGpa4, toIelts } from '~/utils/eligibility.js';
import { extractIeltsScore } from '~/utils/helpers.js';

test('toGpa4: thang 10 / 5 / 4 quy về thang 4, làm tròn 2 chữ số', () => {
  assert.equal(toGpa4(8.5, 10), 3.4);
  assert.equal(toGpa4(4.2, 5), 3.36);
  assert.equal(toGpa4(3.456, 4), 3.46);
  assert.equal(toGpa4('3.40'), 3.4, 'pg trả numeric thành chuỗi; thiếu thang thì là thang 4');
});

test('toGpa4: thiếu, âm, vượt thang hoặc thang sai thì null', () => {
  assert.equal(toGpa4(null, 4), null);
  assert.equal(toGpa4(undefined), null);
  assert.equal(toGpa4('', 10), null);
  assert.equal(toGpa4('abc', 10), null);
  assert.equal(toGpa4(-1, 10), null);
  assert.equal(toGpa4(5, 4), null);
  assert.equal(toGpa4(3, 0), null);
  assert.equal(toGpa4(3, null), null);
});

test('toIelts: IELTS giữ nguyên, TOEFL iBT theo bảng ETS, TOEIC theo cận dưới', () => {
  assert.equal(toIelts('IELTS', 7), 7);
  assert.equal(toIelts('ielts academic', '6.5'), 6.5);
  assert.equal(toIelts('TOEFL iBT', 120), 9);
  assert.equal(toIelts('TOEFL', 100), 7);
  assert.equal(toIelts('toefl-ibt', 94), 7);
  assert.equal(toIelts('TOEFL', 93), 6.5);
  assert.equal(toIelts('TOEFL', 0), 4);
  assert.equal(toIelts('TOEIC', 990), 7.5);
  assert.equal(toIelts('TOEIC', 800), 6.5);
  assert.equal(toIelts('TOEIC', 600), 4);
});

test('toIelts: loại không quy đổi được, thiếu điểm, điểm ngoài thang thì null', () => {
  assert.equal(toIelts('CEFR', 5), null);
  assert.equal(toIelts(null, 7), null);
  assert.equal(toIelts('IELTS', undefined), null);
  assert.equal(toIelts('IELTS', 9.5), null);
  assert.equal(toIelts('TOEFL', 121), null);
  assert.equal(toIelts('TOEIC', 5), null);
  assert.equal(toIelts('IELTS', -1), null);
});

test('extractIeltsScore đọc english_level qua cùng bảng quy đổi', () => {
  assert.equal(extractIeltsScore('IELTS 7.5'), 7.5);
  assert.equal(extractIeltsScore('IELTS 10'), null);
  assert.equal(extractIeltsScore('TOEFL iBT 100'), 7, 'trước đây 7.5: đổi theo bảng ETS (thay đổi có chủ ý)');
  assert.equal(extractIeltsScore('Tiếng Anh khá'), null);
  assert.equal(extractIeltsScore(null), null);
});
