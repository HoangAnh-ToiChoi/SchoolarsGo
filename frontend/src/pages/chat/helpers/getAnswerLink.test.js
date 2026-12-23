import test from 'node:test';
import assert from 'node:assert/strict';

import { getAnswerLink } from '~/pages/chat/helpers/getAnswerLink';

const SOURCES = [
  { n: 1, url: '/scholarships/award', officialUrl: 'https://www.uni.example/award' },
  { n: 2, url: 'https://fund.example/a', officialUrl: null },
];

test('link cùng trang với một nguồn → bấm được, hiện tên trang', () => {
  assert.deepEqual(getAnswerLink('https://uni.example/apply?year=2027', SOURCES), {
    text: 'uni.example',
    href: 'https://uni.example/apply?year=2027',
  });
  assert.equal(getAnswerLink('https://www.fund.example', SOURCES).text, 'fund.example');
});

test('link lạ, link không hợp lệ hoặc chưa có nguồn → null', () => {
  assert.equal(getAnswerLink('https://uni.example.evil.test/award', SOURCES), null);
  assert.equal(getAnswerLink('https://other.example', SOURCES), null);
  assert.equal(getAnswerLink('https://', SOURCES), null);
  assert.equal(getAnswerLink('https://uni.example', []), null);
});
