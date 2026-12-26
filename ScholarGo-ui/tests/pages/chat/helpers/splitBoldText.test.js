import test from 'node:test';
import assert from 'node:assert/strict';

import { splitBoldText } from '~/pages/chat/helpers/splitBoldText';

test('tách đoạn đậm, giữ xuống dòng', () => {
  assert.deepEqual(splitBoldText('• **Chevening** (UK)\nHạn: 05/11'), [
    { text: '• ', bold: false },
    { text: 'Chevening', bold: true },
    { text: ' (UK)\nHạn: 05/11', bold: false },
  ]);
});

test('chuỗi rỗng, dấu sao lẻ và thẻ HTML giữ nguyên là chữ', () => {
  assert.deepEqual(splitBoldText(''), []);
  assert.deepEqual(splitBoldText('a ** b'), [{ text: 'a ** b', bold: false }]);
  assert.deepEqual(splitBoldText('<img src=x onerror=alert(1)>'), [{ text: '<img src=x onerror=alert(1)>', bold: false }]);
});
