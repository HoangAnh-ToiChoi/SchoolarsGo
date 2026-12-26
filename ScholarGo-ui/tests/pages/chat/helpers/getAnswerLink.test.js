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

test('nguồn ở trang dùng chung → chỉ đúng trang đó và trang con bấm được, link khác cùng tên miền thì không', () => {
  const sources = [
    { n: 1, officialUrl: 'https://sites.google.com/view/award/', url: '/scholarships/a' },
    { n: 2, url: 'https://bit.ly/abc' },
    { n: 3, url: 'https://www.facebook.com/profile.php?id=1' },
  ];
  const canOpen = (url) => getAnswerLink(url, sources) !== null;

  assert.equal(canOpen('https://sites.google.com/view/award'), true);
  assert.equal(canOpen('https://sites.google.com/view/award/apply'), true);
  assert.equal(canOpen('https://bit.ly/abc'), true);
  assert.equal(canOpen('https://www.facebook.com/profile.php?id=1'), true);

  assert.equal(canOpen('https://sites.google.com/view/award-fake'), false);
  assert.equal(canOpen('https://sites.google.com/view/award/../evil'), false);
  assert.equal(canOpen('https://bit.ly/evil'), false);
  assert.equal(canOpen('https://www.facebook.com/profile.php?id=2'), false);
});

test('nguồn là trang chủ của trang dùng chung → không mở đường cho mọi link ở đó', () => {
  assert.equal(getAnswerLink('https://docs.google.com/forms/d/evil', [{ n: 1, url: 'https://docs.google.com/' }]), null);
});
