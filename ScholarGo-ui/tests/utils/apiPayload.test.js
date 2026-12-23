import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

import { toPage, toPayload } from '~/utils/apiPayload.js';

const envelope = (body) => ({ data: body, status: 200 });

describe('toPayload', () => {
  it('lấy body.data, bỏ success / message / meta', () => {
    const res = envelope({ success: true, data: { gpa: 3.2 }, message: 'OK' });
    assert.deepEqual(toPayload(res), { gpa: 3.2 });
  });

  it('body không có data thì null', () => {
    assert.equal(toPayload(envelope({ success: true })), null);
    assert.equal(toPayload(undefined), null);
  });
});

describe('toPage', () => {
  it('tách danh sách và meta', () => {
    const res = envelope({ success: true, data: [{ id: 1 }], meta: { page: 1, total: 42 } });
    assert.deepEqual(toPage(res), { items: [{ id: 1 }], meta: { page: 1, total: 42 } });
  });

  it('thiếu data / meta thì mảng rỗng và meta null', () => {
    assert.deepEqual(toPage(envelope({ success: true })), { items: [], meta: null });
  });
});
