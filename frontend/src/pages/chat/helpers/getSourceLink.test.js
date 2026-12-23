import test from 'node:test';
import assert from 'node:assert/strict';

import { getSourceLink } from '~/pages/chat/helpers/getSourceLink';

test('học bổng nội bộ → route trang chi tiết', () => {
  assert.deepEqual(getSourceLink({ url: '/scholarships/chevening-2027', kind: 'scholarship' }), { to: '/scholarships/chevening-2027' });
  assert.deepEqual(getSourceLink({ url: '/scholarships/h%E1%BB%8Dc-b%E1%BB%95ng?x=1' }), { to: '/scholarships/h%E1%BB%8Dc-b%E1%BB%95ng' });
});

test('học bổng thiếu url dùng scholarshipId', () => {
  assert.deepEqual(getSourceLink({ url: null, kind: 'scholarship', scholarshipId: 'abc' }), { to: '/scholarships/abc' });
});

test('học bổng chưa có trang trong app → trang chính thức', () => {
  const source = { url: 'https://uni.example/award', kind: 'scholarship', scholarshipId: 'abc' };
  assert.deepEqual(getSourceLink(source), { href: 'https://uni.example/award' });
});

test('trang ngoài http(s) → href đã qua safeUrl', () => {
  assert.deepEqual(getSourceLink({ url: 'https://example.org/ielts', kind: 'handbook' }), { href: 'https://example.org/ielts' });
});

test('đường dẫn độc hại hoặc lạ → null', () => {
  assert.equal(getSourceLink({ url: 'javascript:alert(1)', kind: 'page' }), null);
  assert.equal(getSourceLink({ url: '//evil.com/x', kind: 'page' }), null);
  assert.equal(getSourceLink({ url: '/scholarships/../admin', kind: 'page' }), null);
  assert.equal(getSourceLink({ url: '/admin', kind: 'page' }), null);
  assert.equal(getSourceLink(null), null);
});
