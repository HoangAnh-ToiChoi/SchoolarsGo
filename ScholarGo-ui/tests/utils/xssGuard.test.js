import test from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { dirname, join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

// File test nằm ở tests/utils/, mã nguồn cần quét ở src/
const SRC_DIR = join(dirname(fileURLToPath(import.meta.url)), '../../src');

// Nơi duy nhất được render HTML thô: tin nhắn chat (sau sanitizeHtml, chỉ giữ vài thẻ, bỏ mọi thuộc tính)
const HTML_ALLOWED_FILES = ['pages/chat/components/messageBubble/index.jsx'];

function listSourceFiles(dir) {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) return listSourceFiles(path);
    const isSource = /\.(js|jsx)$/.test(entry.name) && !entry.name.endsWith('.test.js');
    return isSource ? [path] : [];
  });
}

const files = listSourceFiles(SRC_DIR).map((path) => ({
  name: relative(SRC_DIR, path).replaceAll('\\', '/'),
  code: readFileSync(path, 'utf8'),
}));

const filesMatching = (pattern) => files.filter((file) => pattern.test(file.code)).map((file) => file.name);

test('chỉ tin nhắn chat được render HTML thô và phải qua sanitizeHtml', () => {
  assert.deepEqual(filesMatching(/dangerouslySetInnerHTML/), HTML_ALLOWED_FILES);

  const bubble = files.find((file) => file.name === HTML_ALLOWED_FILES[0]);
  assert.ok(bubble.code.includes('sanitizeHtml('));
});

test('không dùng API gán HTML hay chạy chuỗi thành mã', () => {
  const forbidden = /\.innerHTML\s*=|\.outerHTML\s*=|insertAdjacentHTML\(|document\.write\(|\beval\(|new Function\(/;
  assert.deepEqual(filesMatching(forbidden), []);
});

test('nơi mở link bằng mã (window.open, gán .href) đều phải dùng safeUrl', () => {
  const opensLink = /window\.open\(|\.href\s*=[^=]/;
  const missingSafeUrl = files.filter((file) => opensLink.test(file.code) && !/safeUrl/.test(file.code));

  assert.deepEqual(missingSafeUrl.map((file) => file.name), []);
});
