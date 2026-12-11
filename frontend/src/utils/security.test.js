import test from 'node:test';
import assert from 'node:assert/strict';

import { safeUrl } from './security.js';

test('giữ nguyên link http, https, mailto hợp lệ', () => {
  assert.equal(safeUrl('https://www.chevening.org/scholarships/'), 'https://www.chevening.org/scholarships/');
  assert.equal(safeUrl('  http://example.org/apply?x=1  '), 'http://example.org/apply?x=1');
  assert.equal(safeUrl('mailto:info@example.org'), 'mailto:info@example.org');
});

test('chặn các giao thức chạy được mã: javascript, data, vbscript, file kể cả viết hoa và chèn ký tự điều khiển', () => {
  const attacks = [
    'javascript:alert(1)',
    'JaVaScRiPt:alert(1)',
    'java\tscript:alert(1)',
    '\njavascript:alert(document.cookie)',
    'data:text/html,<script>alert(1)</script>',
    'data:text/html;base64,PHNjcmlwdD5hbGVydCgxKTwvc2NyaXB0Pg==',
    'vbscript:msgbox(1)',
    'file:///etc/passwd',
    'blob:https://evil.example/uuid',
  ];

  attacks.forEach((url) => assert.equal(safeUrl(url), undefined, url));
});

test('chặn link không tuyệt đối: protocol-relative, đường dẫn tương đối và chuỗi rác', () => {
  ['//evil.com/phish', '/admin', 'not-a-url', 'www.example.org', '://x', 'http://'].forEach((url) => {
    assert.equal(safeUrl(url), undefined, url);
  });
});

test('giá trị không phải chuỗi hoặc chỉ có khoảng trắng thì không có link', () => {
  [null, undefined, '', '   ', 42, {}, ['https://example.org']].forEach((value) => {
    assert.equal(safeUrl(value), undefined);
  });
});
