import test from 'node:test';
import assert from 'node:assert/strict';

import { mockService, srcUrl } from './helpers/mockService.js';
import { SCHOLARSHIP_EXPORT_COLUMNS } from '~/constants/internal.js';
import { internal as internalErrors } from '~/constants/errors.js';
import { scholarshipChangesQuerySchema } from '~/validations/internal/internal.validation.js';

const modelRef = mockService(srcUrl('models/scholarship/scholarshipChanges.model.js'));
const { default: scholarshipChangesService } = await import('~/services/scholarship/scholarshipChanges.service.js');
const { default: requireInternalKey } = await import('~/middlewares/requireInternalKey.js');

function row(id, cursorAt) {
  return {
    id, slug: id, title: `HB ${id}`, amount: '1000.50', min_gpa: null, min_ielts: '6.5', deadline: '2027-01-31',
    is_active: true, admin_locked_at: null, updated_at: cursorAt.replace(/\.\d+/, ''), cursor_at: cursorAt,
  };
}

function fakeModel(rows) {
  const calls = [];
  modelRef.current = {
    findChanges: async args => {
      calls.push(args);
      return rows;
    },
  };
  return calls;
}

test('listChanges: dòng đúng thứ tự cột của exportScholarships, numeric thành số, bỏ cursor_at', async () => {
  fakeModel([row('a', '2026-12-01T00:00:00.123456Z')]);

  const { items, next } = await scholarshipChangesService.listChanges({ limit: 10 });

  assert.deepEqual(Object.keys(items[0]), SCHOLARSHIP_EXPORT_COLUMNS);
  assert.equal(items[0].amount, 1000.5);
  assert.equal(items[0].min_ielts, 6.5);
  assert.equal(items[0].min_gpa, null);
  assert.equal(items[0].provider, null);
  assert.equal(items[0].updated_at, '2026-12-01T00:00:00Z');
  assert.equal(next, null);
});

test('listChanges: đủ một trang thì trả con trỏ (since micro giây + afterId) cho trang sau', async () => {
  fakeModel([row('a', '2026-12-01T00:00:00.100000Z'), row('b', '2026-12-01T00:00:00.100000Z')]);

  const { next } = await scholarshipChangesService.listChanges({ limit: 2 });

  assert.deepEqual(next, { since: '2026-12-01T00:00:00.100000Z', afterId: 'b' });
});

test('listChanges: mốc since chuyển nguyên cho SQL (giữ micro giây); không có thay đổi → rỗng', async () => {
  const calls = fakeModel([]);

  const result = await scholarshipChangesService.listChanges({ since: '2026-12-01T07:00:00.123456+07:00', limit: 5 });

  assert.deepEqual(calls[0], { since: '2026-12-01T07:00:00.123456+07:00', afterId: null, limit: 5 });
  assert.deepEqual(result, { items: [], next: null });
});

test('scholarshipChangesQuerySchema: mặc định limit, chặn since sai, afterId thiếu since, limit quá lớn', () => {
  assert.equal(scholarshipChangesQuerySchema.parse({}).limit, 500);
  assert.equal(scholarshipChangesQuerySchema.parse({ since: '2026-12-01T00:00:00.123456Z', limit: '20' }).limit, 20);
  assert.equal(scholarshipChangesQuerySchema.safeParse({ since: 'hôm qua' }).success, false);
  assert.equal(scholarshipChangesQuerySchema.safeParse({ since: '2026-12-01T00:00:00' }).success, false);
  assert.equal(scholarshipChangesQuerySchema.safeParse({ afterId: '11111111-1111-4111-8111-111111111111' }).success, false);
  assert.equal(scholarshipChangesQuerySchema.safeParse({ limit: '5000' }).success, false);
});

function runMiddleware(headerValue) {
  let passed = false;
  const req = { get: name => (name === 'x-internal-key' ? headerValue : undefined) };
  requireInternalKey(req, {}, () => {
    passed = true;
  });
  return passed;
}

test('requireInternalKey: đúng khóa thì qua; sai / thiếu khóa → 401; chưa đặt INTERNAL_KEY thì luôn 401', () => {
  const key = 'internal-secret-0123456789abcdefghij';
  process.env.INTERNAL_KEY = key;
  const invalid = { statusCode: internalErrors.KEY_INVALID.statusCode, code: internalErrors.KEY_INVALID.code };

  assert.equal(runMiddleware(key), true);
  assert.throws(() => runMiddleware(`${key.slice(0, -1)}J`), invalid);
  assert.throws(() => runMiddleware(undefined), invalid);
  delete process.env.INTERNAL_KEY;
  assert.throws(() => runMiddleware(''), invalid);
});

test('requireInternalKey: khóa ngắn hơn 32 ký tự hoặc trùng CHATBOT_KEY coi như chưa đặt → 401', () => {
  const invalid = { statusCode: internalErrors.KEY_INVALID.statusCode, code: internalErrors.KEY_INVALID.code };
  process.env.INTERNAL_KEY = 'short-key';
  assert.throws(() => runMiddleware('short-key'), invalid);
  const shared = 'shared-key-0123456789abcdefghijklmnop';
  process.env.INTERNAL_KEY = shared;
  process.env.CHATBOT_KEY = shared;
  assert.throws(() => runMiddleware(shared), invalid);
  delete process.env.INTERNAL_KEY;
  delete process.env.CHATBOT_KEY;
});
