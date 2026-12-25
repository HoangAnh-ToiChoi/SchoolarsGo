import test from 'node:test';
import assert from 'node:assert/strict';

import { NEWS_FALLBACK_IMAGE } from '~/pages/news/constants';
import { toNewsView } from '~/pages/news/helpers';

test('ghép nguồn và ngày đăng thành một dòng', () => {
  const view = toNewsView({
    link: 'https://example.org/bai',
    imageUrl: 'https://example.org/anh.jpg',
    source: 'VnExpress',
    pubDate: '2026-12-20T03:00:00.000Z',
  });

  assert.equal(view.link, 'https://example.org/bai');
  assert.equal(view.imageSrc, 'https://example.org/anh.jpg');
  assert.match(view.metaLine, /^VnExpress · .*2026/);
});

test('link không an toàn bị bỏ, ảnh không hợp lệ thay bằng ảnh dự phòng', () => {
  const view = toNewsView({ link: 'javascript:alert(1)', imageUrl: 'not-a-url' });

  assert.equal(view.link, undefined);
  assert.equal(view.imageSrc, NEWS_FALLBACK_IMAGE);
  assert.equal(view.metaLine, '');
});
