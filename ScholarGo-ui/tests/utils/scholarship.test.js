import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

import { applySavedStatus, COVERAGE_LABELS, getDeadlineLabel, labelOf, scholarshipPath } from '~/utils/scholarship.js';

describe('scholarshipPath', () => {
  it('ưu tiên slug, không có thì dùng id', () => {
    assert.equal(scholarshipPath({ id: 'u1', slug: 'chevening-scholarship' }), '/scholarships/chevening-scholarship');
    assert.equal(scholarshipPath({ id: 'u1', slug: null }), '/scholarships/u1');
  });

  it('mã hóa slug lạ để không đổi được đường dẫn đích và trả fallback khi thiếu', () => {
    assert.equal(scholarshipPath({ slug: '../admin' }), '/scholarships/..%2Fadmin');
    assert.equal(scholarshipPath({ slug: 'a?x=1#b' }), '/scholarships/a%3Fx%3D1%23b');
    assert.equal(scholarshipPath({}), '/scholarships');
    assert.equal(scholarshipPath(null), '/scholarships');
  });
});

describe('COVERAGE_LABELS', () => {
  it('dịch loại tài trợ tiếng Anh sang tiếng Việt và giữ nguyên nếu ngoài bảng', () => {
    assert.equal(labelOf(COVERAGE_LABELS, 'Full'), 'Toàn phần');
    assert.equal(labelOf(COVERAGE_LABELS, 'Partial'), 'Bán phần');
    assert.equal(labelOf(COVERAGE_LABELS, 'Tuition'), 'Học phí');
    assert.equal(labelOf(COVERAGE_LABELS, 'Khác'), 'Khác');
  });
});


describe('getDeadlineLabel', () => {
  const fixedToday = new Date('2026-11-21T00:00:00.000Z');

  it('handles null / undefined / empty deadline (Chưa công bố)', () => {
    const resultNull = getDeadlineLabel(null, fixedToday);
    assert.equal(resultNull.daysLeft, null);
    assert.equal(resultNull.tone, 'neutral');
    assert.equal(resultNull.short, 'Chưa công bố');
    assert.equal(resultNull.note, 'Theo dõi bài đăng gốc');
    assert.equal(resultNull.badge, 'Chưa công bố');
    assert.equal(resultNull.actionTitle, 'Chưa công bố');
    assert.equal(resultNull.hasDeadline, false);

    const resultUndefined = getDeadlineLabel(undefined, fixedToday);
    assert.equal(resultUndefined.short, 'Chưa công bố');
    assert.equal(resultUndefined.hasDeadline, false);

    const resultEmpty = getDeadlineLabel('', fixedToday);
    assert.equal(resultEmpty.short, 'Chưa công bố');
    assert.equal(resultEmpty.hasDeadline, false);
  });

  it('handles deadline expiring today (daysLeft === 0: Hết hạn hôm nay)', () => {
    const deadline = '2026-11-21';
    const result = getDeadlineLabel(deadline, fixedToday);

    assert.equal(result.daysLeft, 0);
    assert.equal(result.tone, 'urgent');
    assert.equal(result.short, 'Hết hạn hôm nay');
    assert.match(result.note, /21\/11\/2026/);
    assert.match(result.badge, /21\/11\/2026 · Hết hạn hôm nay/);
    assert.equal(result.actionDesc, 'Hôm nay là ngày cuối cùng');
    assert.equal(result.hasDeadline, true);
  });

  it('handles positive days left (n > 0: còn n ngày)', () => {
    // 5 days left -> urgent (<= 10)
    const deadline5 = '2026-11-26';
    const result5 = getDeadlineLabel(deadline5, fixedToday);
    assert.equal(result5.daysLeft, 5);
    assert.equal(result5.tone, 'urgent');
    assert.equal(result5.short, 'còn 5 ngày');
    assert.match(result5.note, /26\/11\/2026/);
    assert.match(result5.badge, /26\/11\/2026 · còn 5 ngày/);
    assert.equal(result5.actionDesc, 'Còn 5 ngày để chuẩn bị hồ sơ');
    assert.equal(result5.hasDeadline, true);

    // 20 days left -> soon (11 - 30)
    const deadline20 = '2026-12-11';
    const result20 = getDeadlineLabel(deadline20, fixedToday);
    assert.equal(result20.daysLeft, 20);
    assert.equal(result20.tone, 'soon');
    assert.equal(result20.short, 'còn 20 ngày');

    // 40 days left -> open (> 30)
    const deadline40 = '2026-12-31';
    const result40 = getDeadlineLabel(deadline40, fixedToday);
    assert.equal(result40.daysLeft, 40);
    assert.equal(result40.tone, 'open');
    assert.equal(result40.short, 'còn 40 ngày');
  });

  it('handles numeric daysLeft input directly', () => {
    const result0 = getDeadlineLabel(0);
    assert.equal(result0.daysLeft, 0);
    assert.equal(result0.short, 'Hết hạn hôm nay');

    const result5 = getDeadlineLabel(5);
    assert.equal(result5.daysLeft, 5);
    assert.equal(result5.short, 'còn 5 ngày');
  });

  it('handles invalid date strings and objects gracefully without throwing', () => {
    const invalidInputs = ['invalid', 'not-a-date', '2026-99-99', 'NaN', new Date('invalid'), NaN];
    for (const input of invalidInputs) {
      const result = getDeadlineLabel(input, fixedToday);
      assert.equal(result.daysLeft, null);
      assert.equal(result.tone, 'neutral');
      assert.equal(result.short, 'Chưa công bố');
      assert.equal(result.badge, 'Chưa công bố');
      assert.equal(result.actionTitle, 'Chưa công bố');
      assert.equal(result.hasDeadline, false);
    }
  });
});

describe('applySavedStatus', () => {
  const today = new Date('2026-12-26T09:00:00');
  const page = {
    items: [
      { id: 'gan', deadline: '2027-01-02T00:00:00', is_saved: false },
      { id: 'xa', deadline: '2027-03-01T00:00:00', is_saved: true },
      { id: 'chuaRo', deadline: null, is_saved: false },
    ],
    meta: { total: 3, expiring_saved: 1 },
  };

  it('chỉ đổi đúng thẻ vừa bấm, giữ nguyên thứ tự; hạn trong 7 ngày thì số trên banner đổi theo', () => {
    const next = applySavedStatus(page, 'gan', true, today);
    assert.deepEqual(next.items.map((item) => [item.id, item.is_saved]), [['gan', true], ['xa', true], ['chuaRo', false]]);
    assert.equal(next.meta.expiring_saved, 2);
    assert.equal(applySavedStatus(next, 'gan', false, today).meta.expiring_saved, 1);
    assert.equal(page.items[0].is_saved, false);
  });

  it('hạn xa hoặc chưa rõ hạn thì không đụng số trên banner', () => {
    assert.equal(applySavedStatus(page, 'xa', false, today).meta.expiring_saved, 1);
    assert.equal(applySavedStatus(page, 'chuaRo', true, today).meta.expiring_saved, 1);
  });

  it('danh sách không có thẻ đó, chưa tải xong hoặc không phải dạng trang thì trả nguyên', () => {
    assert.equal(applySavedStatus(page, 'la', true, today), page);
    assert.equal(applySavedStatus(undefined, 'gan', true, today), undefined);
    const featured = [{ id: 'gan' }];
    assert.equal(applySavedStatus(featured, 'gan', true, today), featured);
  });
});
