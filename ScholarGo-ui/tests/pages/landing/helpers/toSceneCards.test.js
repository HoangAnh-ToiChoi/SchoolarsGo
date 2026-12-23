import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

import { toSceneCards } from '~/pages/landing/helpers/toSceneCards.js';

const scholarship = { id: 'a1', title: 'MEXT', provider: 'Chính phủ Nhật', country: 'JP', deadline: '2027-05-30' };

describe('toSceneCards', () => {
  it('giữ id, tên và dòng phụ', () => {
    const [card] = toSceneCards([scholarship], { today: new Date(2027, 4, 10) });
    assert.equal(card.id, 'a1');
    assert.equal(card.title, 'MEXT');
    assert.equal(card.subtitle, 'Chính phủ Nhật');
    assert.equal(typeof card.deadlineText, 'string');
  });

  it('học bổng thật có đường dẫn, thẻ mẫu thì không', () => {
    assert.ok(toSceneCards([scholarship])[0].to);
    assert.equal(toSceneCards([scholarship], { isSample: true })[0].to, null);
  });
});
