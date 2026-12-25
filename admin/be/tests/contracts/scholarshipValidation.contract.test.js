import test from 'node:test';
import assert from 'node:assert/strict';

import { createScholarshipSchema, updateScholarshipSchema } from '~/validations/scholarship.validation.js';

const BASE = { title: 'A', provider: 'P', country: 'Japan', degree: 'Master' };

test('form admin: số tiền dạng số và hạn dạng YYYY-MM-DD được nhận; ISO vẫn nhận', () => {
  const data = createScholarshipSchema.parse({ ...BASE, amount: 1500, deadline: '2027-03-01' });
  assert.equal(data.amount, 1500);
  assert.equal(data.deadline, '2027-03-01');
  assert.equal(data.is_active, true, 'không gửi is_active thì học bổng mới được hiện');
  assert.equal(updateScholarshipSchema.parse({ amount: '2000.5' }).amount, 2000.5);
  assert.equal(updateScholarshipSchema.parse({ deadline: '2027-03-01T17:00:00.000Z' }).deadline, '2027-03-01T17:00:00.000Z');
});

test('form admin: ngôn ngữ, hình thức, mô tả, yêu cầu được giữ lại (không bị bỏ lặng lẽ)', () => {
  const extra = { language: 'English', coverage: 'Full', summary: 'Mô tả', requirements: 'IELTS 6.5' };
  const data = updateScholarshipSchema.parse(extra);
  assert.deepEqual(data, extra);
});

test('xóa số tiền / hạn nộp gửi null; chuỗi rỗng không biến thành 0', () => {
  assert.deepEqual(updateScholarshipSchema.parse({ amount: null, deadline: null }), { amount: null, deadline: null });
  assert.equal(createScholarshipSchema.parse({ ...BASE, amount: '' }).amount, undefined);
});

test('giá trị sai bị từ chối', () => {
  for (const bad of [{ amount: -1 }, { amount: 'abc' }, { amount: 1e11 }, { deadline: '01/03/2027' }, { deadline: '2027-02-30' }, { degree: '' }]) {
    assert.equal(updateScholarshipSchema.safeParse(bad).success, false, JSON.stringify(bad));
  }
});

test('PATCH amount rỗng không được biến thành NULL trong SQL: khóa bị bỏ hẳn', () => {
  const data = updateScholarshipSchema.parse({ title: 'B', amount: '' });
  assert.deepEqual(Object.keys(data), ['title']);
  assert.equal(updateScholarshipSchema.safeParse({ amount: '' }).success, false, 'không còn gì để cập nhật');
});

test('amount chỉ nhận số hoặc chuỗi số', () => {
  for (const bad of ['  ', false, true, [], '1e3', '12a']) {
    assert.equal(updateScholarshipSchema.safeParse({ amount: bad }).success, false, JSON.stringify(bad));
  }
  assert.equal(updateScholarshipSchema.parse({ amount: ' 1500 ' }).amount, 1500);
});

test('yêu cầu xét điều kiện: quốc tịch (mã ISO, chữ hoa, bỏ trùng) và tuổi tối đa 10–100', () => {
  const data = createScholarshipSchema.parse({ ...BASE, eligible_nationalities: ['vn', 'LA', 'VN'], max_age: '35' });

  assert.deepEqual(data.eligible_nationalities, ['VN', 'LA']);
  assert.equal(data.max_age, 35);
});

test('yêu cầu xét điều kiện: danh sách rỗng hoặc null lưu NULL (Chưa rõ); tuổi null là xóa, rỗng là không gửi', () => {
  assert.deepEqual(updateScholarshipSchema.parse({ eligible_nationalities: [] }), { eligible_nationalities: null });
  assert.deepEqual(updateScholarshipSchema.parse({ eligible_nationalities: null, max_age: null }), { eligible_nationalities: null, max_age: null });
  assert.equal(createScholarshipSchema.parse({ ...BASE, max_age: '' }).max_age, undefined);
});

test('yêu cầu xét điều kiện: mã quốc gia hoặc tuổi sai miền bị từ chối', () => {
  const bad = [
    { eligible_nationalities: ['VNM'] }, { eligible_nationalities: ['V1'] }, { eligible_nationalities: 'VN' },
    { eligible_nationalities: Array.from({ length: 51 }, () => 'VN') },
    { max_age: 9 }, { max_age: 101 }, { max_age: 30.5 }, { max_age: 'abc' },
  ];

  // Kèm một trường hợp lệ: nếu zod bỏ lặng lẽ trường sai thì parse vẫn thành công và test phải báo
  for (const data of bad) {
    assert.equal(updateScholarshipSchema.safeParse({ title: 'A', ...data }).success, false, JSON.stringify(data));
  }
});

test('quốc tịch: "UK" quy thành GB, mã không có trong ISO 3166-1 alpha-2 bị từ chối', () => {
  assert.deepEqual(updateScholarshipSchema.parse({ eligible_nationalities: ['uk', 'GB', 'vn'] }).eligible_nationalities, ['GB', 'VN']);

  for (const bad of [['XX'], ['VN', 'ZZ'], ['EU']]) {
    assert.equal(updateScholarshipSchema.safeParse({ eligible_nationalities: bad }).success, false, JSON.stringify(bad));
  }
});
