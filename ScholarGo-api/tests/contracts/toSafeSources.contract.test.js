import test from 'node:test';
import assert from 'node:assert/strict';

import { CHAT_AI_SOURCE_DEADLINES } from '~/constants/chat.js';
import { addDays, vnToday } from '~/utils/deadline.js';
import toSafeSources from '~/utils/chat/toSafeSources.js';

const TODAY = vnToday();
const inDays = days => ({ date: addDays(TODAY, days), kind: 'admission', appliesTo: '', note: '' });
const daysOf = source => source.deadlines.map(({ date }) => date);

function toSource(deadlines, extra = {}) {
  const item = { n: 1, title: 'Stirling', url: '/scholarships/a', kind: 'scholarship', deadlineState: 'open', deadlines, ...extra };
  return toSafeSources([item])[0];
}

test('9 mốc hạn nộp (Stirling) → giữ đủ, không báo còn mốc ẩn', () => {
  const deadlines = Array.from({ length: 9 }, (_, i) => inDays((i + 1) * 30));

  const source = toSource(deadlines);

  assert.deepEqual(source.deadlines, deadlines);
  assert.equal('hiddenDeadlines' in source, false);
});

test('quá nhiều mốc → bỏ mốc đã qua cũ nhất trước, giữ thứ tự, báo số mốc không hiện', () => {
  const past = Array.from({ length: CHAT_AI_SOURCE_DEADLINES }, (_, i) => inDays(-300 + i));
  const upcoming = [inDays(0), inDays(20), inDays(10)];

  const source = toSource([...past, ...upcoming]);

  assert.deepEqual(daysOf(source), daysOf({ deadlines: [...past.slice(3), ...upcoming] }));
  assert.equal(source.hiddenDeadlines, 3);
});

test('mọi mốc đều còn hạn mà vẫn quá nhiều → bỏ mốc xa nhất', () => {
  const upcoming = Array.from({ length: CHAT_AI_SOURCE_DEADLINES + 1 }, (_, i) => inDays(100 - i));

  const source = toSource(upcoming);

  assert.deepEqual(daysOf(source), daysOf({ deadlines: upcoming.slice(1) }));
  assert.equal(source.hiddenDeadlines, 1);
});

test('mốc hỏng không chiếm chỗ của mốc thật và không tính là mốc ẩn', () => {
  const broken = Array.from({ length: 20 }, () => ({ date: 'x', kind: 'admission' }));

  const source = toSource([...broken, inDays(5)]);

  assert.deepEqual(daysOf(source), [addDays(TODAY, 5)]);
  assert.equal('hiddenDeadlines' in source, false);
});

test('emoji nằm ở chỗ cắt tên nguồn → không để lại nửa ký tự', () => {
  const { title } = toSource([], { title: `${'a'.repeat(199)}😀` });
  assert.equal(title, 'a'.repeat(199));
});

test('quá nhiều mốc → hạn học bổng còn nộp được không bị hạn trường hay mốc chưa rõ ngày đẩy ra', () => {
  const admissions = Array.from({ length: CHAT_AI_SOURCE_DEADLINES }, (_, i) => inDays(i + 1));
  const undated = Array.from({ length: CHAT_AI_SOURCE_DEADLINES }, (_, i) => ({ ...inDays(0), date: null, note: `đợt ${i}` }));
  const award = { ...inDays(200), kind: 'scholarship' };

  assert.equal(daysOf(toSource([...admissions, award])).includes(award.date), true);
  assert.equal(daysOf(toSource([...undated, award])).includes(award.date), true);
});

test('ngày không có thật (30/02, tháng 13) → coi như không có ngày, giữ ghi chú nếu có', () => {
  const source = toSource([{ ...inDays(1), date: '2027-02-30', note: 'cuối tháng 2' }, { ...inDays(1), date: '2027-13-01' }], { checkedAt: '2027-02-31' });

  assert.deepEqual(source.deadlines, [{ date: null, kind: 'admission', appliesTo: '', note: 'cuối tháng 2' }]);
  assert.equal(source.checkedAt, null);
});

// Web ghép mã này vào đường dẫn API (/saved/<id>): "../auth/logout" sẽ biến nút Lưu thành lệnh đăng xuất
test('scholarshipId không phải UUID → null, thẻ nguồn vẫn giữ', () => {
  const id = '9b1f0c2e-2027-4c4c-8a8a-00000000c027';
  assert.equal(toSource([], { scholarshipId: id }).scholarshipId, id);

  for (const scholarshipId of ['../auth/logout', 's1', '', `${id}/../x`, `${id}\n`, 42, null, undefined, [id]]) {
    const source = toSource([], { scholarshipId });
    assert.equal(source.scholarshipId, null, String(scholarshipId));
    assert.equal(source.title, 'Stirling');
  }
});
