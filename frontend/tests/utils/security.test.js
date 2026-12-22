import test from 'node:test';
import assert from 'node:assert/strict';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';

import { safeUrl } from '~/utils/security.js';
import { buildSections } from '~/pages/scholarshipDetail/helpers/buildSections.js';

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

test('chuỗi script trong tên và mô tả học bổng bị React thoát thành chữ thuần, không thực thi HTML', () => {
  const scraped = {
    title: 'Học bổng <script>alert(1)</script><img src=x onerror=alert(2)>',
    description: 'Mô tả <svg onload=alert(3)> <b>chi tiết</b>',
    eligibility: '- Tốt nghiệp đại học <script>fetch("https://evil.example")</script>',
    benefits: '- <iframe src="javascript:alert(4)"></iframe> Học phí',
  };
  const sections = buildSections(scraped);
  const markup = renderToStaticMarkup(
    React.createElement(
      'article',
      null,
      React.createElement('h1', null, scraped.title),
      sections.map((section) =>
        React.createElement(
          'section',
          { key: section.id },
          section.text ? React.createElement('p', null, section.text) : null,
          section.items?.map((item, idx) => React.createElement('li', { key: idx }, item))
        )
      )
    )
  );

  assert.doesNotMatch(markup, /<script|<img|<svg|<iframe|<[^>]*\son(?:error|load)\s*=/i);
  assert.match(markup, /&lt;script&gt;alert\(1\)&lt;\/script&gt;/);
  assert.match(markup, /&lt;img src=x onerror=alert\(2\)&gt;/);
  assert.match(markup, /&lt;svg onload=alert\(3\)&gt;/);
});
