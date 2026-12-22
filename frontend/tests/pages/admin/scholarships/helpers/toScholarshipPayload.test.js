import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

import { toScholarshipPayload } from '~/pages/admin/scholarships/helpers/toScholarshipPayload.js';

const INITIAL = { title: 'A', degree: 'PhD', amount: 1000, deadline: '2026-12-31', requirements: 'IELTS', language: '' };

describe('toScholarshipPayload', () => {
  it('thêm mới: bỏ ô trống, đổi số tiền sang số', () => {
    const payload = toScholarshipPayload({ title: 'A', amount: '1500', deadline: '', language: '' });
    assert.deepEqual(payload, { title: 'A', amount: 1500 });
  });

  it('sửa: chỉ gửi trường đã đổi, kèm id', () => {
    const payload = toScholarshipPayload({ ...INITIAL, title: 'B', amount: '1000' }, { id: 7, initial: INITIAL });
    assert.deepEqual(payload, { id: 7, title: 'B' });
  });

  it('sửa: không đổi gì thì chỉ còn id', () => {
    assert.deepEqual(toScholarshipPayload({ ...INITIAL }, { id: 7, initial: INITIAL }), { id: 7 });
  });

  it('quốc tịch gửi mảng mã chữ hoa, tuổi tối đa gửi số; thêm mới bỏ ô trống', () => {
    const payload = toScholarshipPayload({ title: 'A', eligible_nationalities: 'vn, la', max_age: '35' });

    assert.deepEqual(payload, { title: 'A', eligible_nationalities: ['VN', 'LA'], max_age: 35 });
    assert.deepEqual(toScholarshipPayload({ title: 'A', eligible_nationalities: '', max_age: '' }), { title: 'A' });
  });

  it('sửa: xóa quốc tịch gửi [] (server lưu NULL), xóa tuổi tối đa gửi null', () => {
    const initial = { title: 'A', eligible_nationalities: 'VN', max_age: 35 };
    const payload = toScholarshipPayload({ ...initial, eligible_nationalities: '', max_age: '' }, { id: 7, initial });

    assert.deepEqual(payload, { id: 7, eligible_nationalities: [], max_age: null });
  });

  it('sửa: xóa số tiền / hạn nộp gửi null, xóa chữ gửi chuỗi rỗng, ô bắt buộc để trống thì không gửi', () => {
    const form = { ...INITIAL, amount: '', deadline: '', requirements: '', degree: '' };
    const payload = toScholarshipPayload(form, { id: 7, initial: INITIAL });
    assert.deepEqual(payload, { id: 7, amount: null, deadline: null, requirements: '' });
  });
});
