import test from 'node:test';
import assert from 'node:assert/strict';

import { mockService, srcUrl } from './helpers/mockService.js';
import { alert as alertErrors } from '~/constants/errors.js';
import { ALERT_FILTER_KEYS, ALERT_MAX_PER_USER, ALERT_TEXT_MAX } from '~/constants/alert.js';
import { alertFilterKey, compactFilters } from '~/utils/alert/alertFilter.js';
import { alertCreateSchema, alertUpdateSchema, alertIdSchema, alertLimitSchema } from '~/validations/alert/alert.validation.js';

// Giả lập model TRƯỚC khi nạp service
const modelRef = mockService(srcUrl('models/alert/alert.model.js'));
const { default: alertService } = await import('~/services/alert/alert.service.js');

const rejectsWith = (promise, error) => assert.rejects(promise, { statusCode: error.statusCode, code: error.code });

// Model giả có trạng thái: ghi lại lời gọi để kiểm tra điều kiện lọc theo user_id và nội dung cập nhật
// limit: giới hạn người dùng đã chọn (null = chưa chọn, dùng mặc định 5)
const fakeModel = ({ alerts = [], createReturnsNull = false, limit = null } = {}) => {
  const store = [...alerts];
  const calls = { create: [], update: [], delete: [], saveLimit: [] };
  return {
    calls,
    store,
    findAllByUser: async (userId) => store.filter((a) => a.user_id === userId),
    findByIdAndUser: async (id, userId) => store.find((a) => a.id === id && a.user_id === userId) ?? null,
    create: async (userId, filters) => {
      calls.create.push({ userId, filters });
      if (createReturnsNull) return null;
      const row = { id: `new-${store.length}`, user_id: userId, filters, enabled: true };
      store.push(row);
      return row;
    },
    update: async (id, userId, changes) => {
      calls.update.push({ id, userId, changes });
      const row = store.find((a) => a.id === id && a.user_id === userId);
      return row ? Object.assign(row, changes) : null;
    },
    findLimit: async () => limit,
    saveLimit: async (userId, value) => calls.saveLimit.push({ userId, limit: value }),
    deleteManyByUser: async (ids, userId) => {
      ids.forEach((id) => calls.delete.push({ id, userId }));
      ids.forEach((id) => store.splice(store.findIndex((a) => a.id === id && a.user_id === userId), 1));
    },
    deleteByIdAndUser: async (id, userId) => {
      calls.delete.push({ id, userId });
      const index = store.findIndex((a) => a.id === id && a.user_id === userId);
      if (index < 0) return 0;
      store.splice(index, 1);
      return 1;
    },
  };
};

const makeAlerts = (userId, count) =>
  Array.from({ length: count }, (_, i) => ({ id: `a${i}`, user_id: userId, filters: { country: `C${i}` }, enabled: true }));

// ---------- AlertService.create ----------

test('AlertService.create tạo theo dõi cho đúng người dùng', async () => {
  const model = fakeModel();
  modelRef.current = model;
  const created = await alertService.create('u1', { country: 'Japan', degree: 'Master' });
  assert.deepEqual(model.calls.create, [{ userId: 'u1', filters: { country: 'Japan', degree: 'Master' } }]);
  assert.equal(created.user_id, 'u1');
});

test('AlertService.create: bộ lọc trùng (khác thứ tự khóa) → 409 ALERT_ALREADY_EXISTS', async () => {
  modelRef.current = fakeModel({ alerts: [{ id: 'a1', user_id: 'u1', filters: { degree: 'Master', country: 'Japan' } }] });
  await rejectsWith(alertService.create('u1', { country: 'Japan', degree: 'Master' }), alertErrors.ALREADY_EXISTS);
});

test('AlertService.create: trùng bộ lọc kể cả khi đã đủ giới hạn vẫn báo ALREADY_EXISTS, không phải LIMIT_REACHED', async () => {
  modelRef.current = fakeModel({ alerts: makeAlerts('u1', ALERT_MAX_PER_USER) });
  await rejectsWith(alertService.create('u1', { country: 'C0' }), alertErrors.ALREADY_EXISTS);
});

test('AlertService.create: đủ 5 theo dõi, thêm bộ lọc mới → xóa theo dõi cũ nhất rồi tạo, trả replaced', async () => {
  const alerts = makeAlerts('u1', ALERT_MAX_PER_USER);
  const model = fakeModel({ alerts });
  modelRef.current = model;
  const created = await alertService.create('u1', { country: 'Moi' });
  assert.deepEqual(model.calls.delete, [{ id: alerts[0].id, userId: 'u1' }]);
  assert.deepEqual(created.filters, { country: 'Moi' });
  assert.deepEqual(created.replaced, [{ id: alerts[0].id, filters: alerts[0].filters }]);
});

test('AlertService.create: theo dõi đang tắt vẫn tính vào giới hạn (cũ nhất vẫn bị thay)', async () => {
  const alerts = makeAlerts('u1', ALERT_MAX_PER_USER).map((a) => ({ ...a, enabled: false }));
  const model = fakeModel({ alerts });
  modelRef.current = model;
  const created = await alertService.create('u1', { country: 'Moi' });
  assert.equal(created.replaced[0].id, alerts[0].id);
});

test('AlertService.create: còn 4 theo dõi thì tạo được cái thứ 5', async () => {
  const model = fakeModel({ alerts: makeAlerts('u1', ALERT_MAX_PER_USER - 1) });
  modelRef.current = model;
  const created = await alertService.create('u1', { country: 'Moi' });
  assert.deepEqual(created.filters, { country: 'Moi' });
  assert.deepEqual(created.replaced, []);
  assert.equal(model.calls.delete.length, 0);
});

test('AlertService.create: theo dõi của người khác không tính vào giới hạn hay trùng lặp của mình', async () => {
  modelRef.current = fakeModel({ alerts: makeAlerts('other', ALERT_MAX_PER_USER) });
  const created = await alertService.create('u1', { country: 'C0' });
  assert.equal(created.user_id, 'u1');
});

test('AlertService.create: DB báo trùng (hai request cùng lúc, model trả null) → 409 ALERT_ALREADY_EXISTS', async () => {
  modelRef.current = fakeModel({ createReturnsNull: true });
  await rejectsWith(alertService.create('u1', { country: 'Japan' }), alertErrors.ALREADY_EXISTS);
});

test('AlertService.create: chọn giới hạn 1, đang theo dõi 1 → thay luôn theo dõi đó bằng bộ lọc mới', async () => {
  const alerts = makeAlerts('u1', 1);
  const model = fakeModel({ alerts, limit: 1 });
  modelRef.current = model;
  const created = await alertService.create('u1', { country: 'Moi' });
  assert.deepEqual(model.calls.delete, [{ id: 'a0', userId: 'u1' }]);
  assert.deepEqual(model.store.map((a) => a.filters), [{ country: 'Moi' }]);
  assert.equal(created.replaced.length, 1);
});

test('AlertService.create: giới hạn 3, có 2 → tạo thêm, không xóa gì', async () => {
  const model = fakeModel({ alerts: makeAlerts('u1', 2), limit: 3 });
  modelRef.current = model;
  const created = await alertService.create('u1', { country: 'Moi' });
  assert.deepEqual(created.replaced, []);
  assert.equal(model.store.length, 3);
});

test('AlertService.create: giới hạn lưu sai (không thuộc 1/3/5) → dùng mặc định 5', async () => {
  const model = fakeModel({ alerts: makeAlerts('u1', 4), limit: 2 });
  modelRef.current = model;
  const created = await alertService.create('u1', { country: 'Moi' });
  assert.deepEqual(created.replaced, []);
});

// ---------- AlertService.setLimit ----------

test('AlertService.setLimit: hạ từ 5 xuống 3 khi đang có 5 → lưu giới hạn, xóa ngay 2 theo dõi cũ nhất', async () => {
  const model = fakeModel({ alerts: makeAlerts('u1', 5) });
  modelRef.current = model;
  const result = await alertService.setLimit('u1', 3);
  assert.deepEqual(model.calls.saveLimit, [{ userId: 'u1', limit: 3 }]);
  assert.deepEqual(result.removed.map((a) => a.id), ['a0', 'a1']);
  assert.deepEqual(model.store.map((a) => a.id), ['a2', 'a3', 'a4']);
});

test('AlertService.setLimit: nâng giới hạn hoặc đang ít hơn → không xóa gì', async () => {
  const model = fakeModel({ alerts: makeAlerts('u1', 2) });
  modelRef.current = model;
  const result = await alertService.setLimit('u1', 3);
  assert.deepEqual(result, { limit: 3, removed: [] });
  assert.equal(model.calls.delete.length, 0);
});

test('alertLimitSchema chỉ nhận 1, 3, 5 kiểu số', () => {
  [1, 3, 5].forEach((limit) => assert.equal(alertLimitSchema.safeParse({ limit }).success, true));
  [0, 2, 4, 6, '3', 3.5, null].forEach((limit) => assert.equal(alertLimitSchema.safeParse({ limit }).success, false));
  assert.equal(alertLimitSchema.safeParse({ limit: 3, extra: 1 }).success, false);
});

// ---------- AlertService.getAll ----------

test('AlertService.getAll chỉ trả theo dõi của người dùng', async () => {
  modelRef.current = fakeModel({ alerts: [...makeAlerts('u1', 2), ...makeAlerts('u2', 3)] });
  const list = await alertService.getAll('u1');
  assert.equal(list.length, 2);
  assert.ok(list.every((a) => a.user_id === 'u1'));
});

// ---------- AlertService.setEnabled ----------

test('AlertService.setEnabled: tắt chỉ đổi enabled, không đụng enabled_at', async () => {
  const model = fakeModel({ alerts: [{ id: 'a1', user_id: 'u1', filters: { country: 'Japan' }, enabled: true }] });
  modelRef.current = model;
  const updated = await alertService.setEnabled('u1', 'a1', false);
  assert.deepEqual(model.calls.update, [{ id: 'a1', userId: 'u1', changes: { enabled: false } }]);
  assert.equal(updated.enabled, false);
});

test('AlertService.setEnabled: bật lại dời enabled_at tới hiện tại (ISO có múi giờ) để không báo bù', async () => {
  const model = fakeModel({ alerts: [{ id: 'a1', user_id: 'u1', filters: { country: 'Japan' }, enabled: false }] });
  modelRef.current = model;
  const before = Date.now();
  await alertService.setEnabled('u1', 'a1', true);
  const [{ changes }] = model.calls.update;
  assert.equal(changes.enabled, true);
  assert.match(changes.enabled_at, /Z$|[+-]\d{2}:\d{2}$/);
  const movedTo = Date.parse(changes.enabled_at);
  assert.ok(movedTo >= before && movedTo <= Date.now(), 'enabled_at phải là thời điểm hiện tại');
});

test('AlertService.setEnabled: giữ nguyên trạng thái thì không ghi DB và không dời enabled_at', async () => {
  const model = fakeModel({ alerts: [{ id: 'a1', user_id: 'u1', filters: { country: 'Japan' }, enabled: true }] });
  modelRef.current = model;
  const result = await alertService.setEnabled('u1', 'a1', true);
  assert.equal(model.calls.update.length, 0);
  assert.equal(result.id, 'a1');
});

test('AlertService.setEnabled: theo dõi của người khác hoặc không có → 404 ALERT_NOT_FOUND', async () => {
  const model = fakeModel({ alerts: [{ id: 'a1', user_id: 'u1', filters: { country: 'Japan' }, enabled: true }] });
  modelRef.current = model;
  await rejectsWith(alertService.setEnabled('u2', 'a1', false), alertErrors.NOT_FOUND);
  await rejectsWith(alertService.setEnabled('u1', 'khong-co', false), alertErrors.NOT_FOUND);
  assert.equal(model.calls.update.length, 0);
});

test('AlertService.setEnabled: bản ghi biến mất giữa chừng (update trả null) → 404', async () => {
  const model = fakeModel({ alerts: [{ id: 'a1', user_id: 'u1', filters: { country: 'Japan' }, enabled: true }] });
  modelRef.current = { ...model, update: async () => null };
  await rejectsWith(alertService.setEnabled('u1', 'a1', false), alertErrors.NOT_FOUND);
});

// ---------- AlertService.remove ----------

test('AlertService.remove xóa theo dõi của chính người dùng', async () => {
  const model = fakeModel({ alerts: [{ id: 'a1', user_id: 'u1', filters: { country: 'Japan' } }] });
  modelRef.current = model;
  await alertService.remove('u1', 'a1');
  assert.equal(model.store.length, 0);
});

test('AlertService.remove: của người khác hoặc không có → 404 ALERT_NOT_FOUND, bản ghi còn nguyên', async () => {
  const model = fakeModel({ alerts: [{ id: 'a1', user_id: 'u1', filters: { country: 'Japan' } }] });
  modelRef.current = model;
  await rejectsWith(alertService.remove('u2', 'a1'), alertErrors.NOT_FOUND);
  await rejectsWith(alertService.remove('u1', 'khong-co'), alertErrors.NOT_FOUND);
  assert.equal(model.store.length, 1);
});

// ---------- alertFilterKey / compactFilters ----------

test('alertFilterKey: khác thứ tự khóa vẫn cùng khóa, khóa lạ bị bỏ, thiếu khóa = null', () => {
  assert.equal(alertFilterKey({ country: 'Japan', degree: 'Master' }), alertFilterKey({ degree: 'Master', country: 'Japan' }));
  assert.equal(alertFilterKey({ country: 'Japan', page: 3 }), alertFilterKey({ country: 'Japan' }));
  assert.notEqual(alertFilterKey({ country: 'Japan' }), alertFilterKey({ country: 'Korea' }));
  assert.notEqual(alertFilterKey({ min_gpa: 3 }), alertFilterKey({ min_ielts: 3 }));
});

test('compactFilters: cắt khoảng trắng, bỏ chuỗi trắng và số 0', () => {
  const result = compactFilters({ search: '  Harvard  ', country: '   ', min_gpa: 0, min_ielts: 6.5, degree: '' });
  assert.deepEqual(result, { search: 'Harvard', min_ielts: 6.5 });
});

// ---------- alertCreateSchema ----------

const parseFilters = (filters) => alertCreateSchema.safeParse({ filters });

test('alertCreateSchema nhận cả 9 tiêu chí hợp lệ', () => {
  const full = {
    search: 'Harvard', country: 'Japan', degree: 'Master', language: 'English', coverage: 'Full',
    field: 'Engineering', min_gpa: 3.2, min_ielts: 6.5, amount_min: 1000,
  };
  assert.deepEqual(Object.keys(full).sort(), [...ALERT_FILTER_KEYS].sort());
  const result = parseFilters(full);
  assert.equal(result.success, true);
  assert.deepEqual(result.data.filters, full);
});

test('alertCreateSchema: khóa lạ (scope, page, featured…) bị bỏ, không gây lỗi', () => {
  const result = parseFilters({ country: 'Japan', scope: 'domestic', page: 2, limit: 5, featured: 'true', hack: 'x' });
  assert.equal(result.success, true);
  assert.deepEqual(result.data.filters, { country: 'Japan' });
});

test('alertCreateSchema: không có tiêu chí nào → lỗi', () => {
  assert.equal(parseFilters({}).success, false);
  assert.equal(parseFilters({ scope: 'domestic', page: 2 }).success, false);
});

test('alertCreateSchema: chuỗi trắng và số 0 không tính là tiêu chí', () => {
  assert.equal(parseFilters({ search: '   ' }).success, false);
  assert.equal(parseFilters({ country: '' }).success, false);
  assert.equal(parseFilters({ min_gpa: 0 }).success, false);
  assert.equal(parseFilters({ amount_min: 0, min_ielts: 0 }).success, false);
});

test('alertCreateSchema: tiêu chí trống đi kèm một tiêu chí thật thì chỉ giữ tiêu chí thật, đã cắt khoảng trắng', () => {
  const result = parseFilters({ search: '  Chevening ', country: '  ', min_gpa: 0 });
  assert.equal(result.success, true);
  assert.deepEqual(result.data.filters, { search: 'Chevening' });
});

test('alertCreateSchema: giá trị sai luật trang chủ → lỗi (degree, language, coverage, GPA, IELTS, amount)', () => {
  assert.equal(parseFilters({ degree: 'Tiến sĩ' }).success, false);
  assert.equal(parseFilters({ language: 'Klingon' }).success, false);
  assert.equal(parseFilters({ coverage: 'Nope' }).success, false);
  assert.equal(parseFilters({ min_gpa: 4.5 }).success, false);
  assert.equal(parseFilters({ min_ielts: 10 }).success, false);
  assert.equal(parseFilters({ amount_min: -1 }).success, false);
  assert.equal(parseFilters({ search: 'x'.repeat(256) }).success, false);
});

test('alertCreateSchema: thiếu filters hoặc filters không phải object → lỗi', () => {
  assert.equal(alertCreateSchema.safeParse({}).success, false);
  assert.equal(alertCreateSchema.safeParse({ filters: 'Japan' }).success, false);
  assert.equal(alertCreateSchema.safeParse({ filters: null }).success, false);
});

// ---------- alertUpdateSchema / alertIdSchema ----------

test('alertUpdateSchema chỉ nhận enabled kiểu boolean', () => {
  assert.equal(alertUpdateSchema.safeParse({ enabled: true }).success, true);
  assert.equal(alertUpdateSchema.safeParse({ enabled: false }).success, true);
  assert.equal(alertUpdateSchema.safeParse({}).success, false);
  assert.equal(alertUpdateSchema.safeParse({ enabled: 'true' }).success, false);
  assert.equal(alertUpdateSchema.safeParse({ enabled: 1 }).success, false);
});

test('alertIdSchema chỉ nhận uuid', () => {
  assert.equal(alertIdSchema.safeParse({ id: '3f2b8c1e-5d4a-4b6f-9a1e-0c2d3e4f5a6b' }).success, true);
  assert.equal(alertIdSchema.safeParse({ id: 'abc' }).success, false);
  assert.equal(alertIdSchema.safeParse({}).success, false);
});

// ---------- create: DB từ chối do request khác chen giữa ----------

// Lần đọc đầu thấy chưa đủ; model từ chối ghi (trả null); lần đọc lại thấy `afterRace`
const racingModel = (afterRace) => {
  let reads = 0;
  return {
    findAllByUser: async () => {
      reads += 1;
      return reads === 1 ? makeAlerts('u1', 2) : afterRace;
    },
    findLimit: async () => null,
    create: async () => null,
  };
};

test('AlertService.create: model từ chối ghi, đọc lại thấy đã đủ 5 → ALERT_LIMIT_REACHED', async () => {
  modelRef.current = racingModel(makeAlerts('u1', ALERT_MAX_PER_USER));
  await rejectsWith(alertService.create('u1', { country: 'Moi' }), alertErrors.LIMIT_REACHED);
});

test('AlertService.create: model từ chối ghi, đọc lại chưa đủ 5 → ALERT_ALREADY_EXISTS', async () => {
  modelRef.current = racingModel(makeAlerts('u1', 3));
  await rejectsWith(alertService.create('u1', { country: 'Moi' }), alertErrors.ALREADY_EXISTS);
});

// ---------- alertCreateSchema: luật chặt hơn ----------

const LONG_OK = 'a'.repeat(ALERT_TEXT_MAX);
const TEXT_KEYS = ['search', 'country', 'field'];

test('alertCreateSchema: chữ tối đa 100 ký tự (100 nhận, 101 từ chối)', () => {
  for (const key of TEXT_KEYS) {
    assert.equal(parseFilters({ [key]: LONG_OK }).success, true, key);
    assert.equal(parseFilters({ [key]: `${LONG_OK}a` }).success, false, key);
  }
});

test('alertCreateSchema: độ dài tính sau khi cắt khoảng trắng', () => {
  assert.equal(parseFilters({ search: `  ${LONG_OK}  ` }).success, true);
});

test('alertCreateSchema: chặn ký tự điều khiển và NUL trong mọi tiêu chí chữ', () => {
  for (const key of TEXT_KEYS) {
    assert.equal(parseFilters({ [key]: 'Jap\u0000an' }).success, false, `${key} NUL`);
    assert.equal(parseFilters({ [key]: 'Jap\u0007an' }).success, false, `${key} BEL`);
    assert.equal(parseFilters({ [key]: 'Jap\nan' }).success, false, `${key} xuống dòng`);
  }
});

test('alertCreateSchema: chặn surrogate lẻ, vẫn nhận emoji hoàn chỉnh và tiếng Việt', () => {
  assert.equal(parseFilters({ search: 'ab\uD800' }).success, false);
  assert.equal(parseFilters({ search: '\uDC00ab' }).success, false);
  assert.equal(parseFilters({ search: 'học bổng 🎓' }).success, true);
  assert.equal(parseFilters({ country: 'Việt Nam' }).success, true);
});

test('alertCreateSchema: chuỗi không có chữ hay số nào ("%", "_") bị từ chối vì khớp mọi học bổng', () => {
  for (const key of TEXT_KEYS) {
    assert.equal(parseFilters({ [key]: '%' }).success, false, `${key} %`);
    assert.equal(parseFilters({ [key]: '_' }).success, false, `${key} _`);
    assert.equal(parseFilters({ [key]: ' % % ' }).success, false, `${key} nhiều %`);
  }
  assert.equal(parseFilters({ search: '100%' }).success, true);
});

test('alertCreateSchema: boolean, mảng, object, null cho mọi tiêu chí → lỗi', () => {
  const bad = [true, false, [3], ['Japan'], {}, { a: 1 }, null];
  for (const key of ALERT_FILTER_KEYS) {
    for (const value of bad) {
      assert.equal(parseFilters({ country: 'Japan', [key]: value }).success, false, `${key} = ${JSON.stringify(value)}`);
    }
  }
});

test('alertCreateSchema: số dạng chuỗi vẫn nhận và đổi thành số', () => {
  const result = parseFilters({ min_gpa: '3.5', min_ielts: '6.5', amount_min: '1000' });
  assert.equal(result.success, true);
  assert.deepEqual(result.data.filters, { min_gpa: 3.5, min_ielts: 6.5, amount_min: 1000 });
});

test('alertCreateSchema: chuỗi rỗng hoặc trắng coi như không chọn, kể cả ở trường số', () => {
  const result = parseFilters({ country: 'Japan', search: '', field: '   ', min_gpa: '', amount_min: ' ' });
  assert.equal(result.success, true);
  assert.deepEqual(result.data.filters, { country: 'Japan' });
  assert.equal(parseFilters({ search: '', min_gpa: '' }).success, false);
});

test('alertCreateSchema: khóa lạ mang giá trị xấu vẫn chỉ bị bỏ, không làm hỏng yêu cầu', () => {
  const result = parseFilters({ country: 'Japan', scope: ['x'], hack: { a: 1 }, page: true });
  assert.equal(result.success, true);
  assert.deepEqual(result.data.filters, { country: 'Japan' });
});
