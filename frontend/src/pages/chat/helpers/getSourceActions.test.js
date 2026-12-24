import test from 'node:test';
import assert from 'node:assert/strict';

import { getSourceActions } from '~/pages/chat/helpers/getSourceActions';

const inApp = { kind: 'scholarship', scholarshipId: 's1', url: '/scholarships/chevening' };

test('học bổng trong ScholarsGo → lưu được; có link chính thức thì thêm nút mở trang', () => {
  assert.deepEqual(getSourceActions(inApp), { saveId: 's1', officialUrl: null });
  assert.deepEqual(getSourceActions({ ...inApp, officialUrl: 'https://www.chevening.org/' }), {
    saveId: 's1',
    officialUrl: 'https://www.chevening.org/',
  });
});

test('học bổng chưa có trong ScholarsGo → chỉ mở trang chính thức, không có nút lưu', () => {
  const outside = { kind: 'scholarship', scholarshipId: 's2', url: 'https://uni.example/award' };
  assert.deepEqual(getSourceActions(outside), { saveId: null, officialUrl: 'https://uni.example/award' });
});

test('cẩm nang, trang chương trình học, link độc hại → không có nút', () => {
  const none = { saveId: null, officialUrl: null };
  assert.deepEqual(getSourceActions({ kind: 'handbook', url: 'https://example.org/ielts' }), none);
  assert.deepEqual(getSourceActions({ kind: 'scholarship', url: 'javascript:alert(1)' }), none);
  assert.deepEqual(getSourceActions({ ...inApp, officialUrl: 'javascript:alert(1)' }), { saveId: 's1', officialUrl: null });
  assert.deepEqual(getSourceActions(null), none);
});
