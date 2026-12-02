import test from 'node:test';
import assert from 'node:assert/strict';

import { mockService, srcUrl } from './helpers/mockService.js';

const modelRef = mockService(srcUrl('models/admin.model.js'));
const sessionRef = mockService(srcUrl('services/session.service.js'));
const loginLockModelRef = mockService(srcUrl('models/loginLock.model.js'));
const { default: adminService } = await import('~/services/admin.service.js');

sessionRef.current = { async endAllForUser() { return undefined; } };

function recordingModel(result) {
  const calls = [];
  modelRef.current = {
    async createScholarship(data) {
      calls.push(['create', data]);
      return result;
    },
    async updateScholarship(id, data) {
      calls.push(['update', id, data]);
      return result;
    },
  };
  return calls;
}

test('R25 tạo học bổng: hạn ISO 17:00Z (0h VN hôm sau) ghi thành ngày VN', async () => {
  const calls = recordingModel({ id: 's1' });
  await adminService.addScholarship({ title: 'A', deadline: '2026-12-01T17:00:00.000Z' });
  const [, data] = calls[0];
  assert.equal(data.deadline, '2026-12-02');
  assert.equal(data.is_active, true);
});

test('R25 sửa học bổng: hạn ISO đổi về ngày VN; hạn null và không gửi hạn giữ nguyên', async () => {
  const calls = recordingModel({ id: 's1' });
  await adminService.modifyScholarship('s1', { deadline: '2026-12-01T16:59:00.000Z' });
  await adminService.modifyScholarship('s1', { deadline: null });
  await adminService.modifyScholarship('s1', { title: 'B' });
  assert.equal(calls[0][2].deadline, '2026-12-01');
  assert.equal(calls[1][2].deadline, null);
  assert.equal('deadline' in calls[2][2], false);
});

test('admin gõ nước / mức tài trợ tự do ("UK", "Tuition Only") → ghi giá trị chuẩn; không gửi thì không đụng', async () => {
  const calls = recordingModel({ id: 's1' });
  await adminService.addScholarship({ title: 'A', country: 'UK', coverage: 'Tuition Only' });
  await adminService.modifyScholarship('s1', { country: 'Việt Nam', coverage: 'Học bổng riêng' });
  await adminService.modifyScholarship('s1', { title: 'B' });
  assert.equal(calls[0][1].country, 'United Kingdom');
  assert.equal(calls[0][1].coverage, 'Tuition');
  assert.equal(calls[1][2].country, 'Vietnam');
  assert.equal(calls[1][2].coverage, 'Học bổng riêng');
  assert.equal('country' in calls[2][2], false);
  assert.equal('coverage' in calls[2][2], false);
});

test('sửa học bổng không tồn tại → 404', async () => {
  recordingModel(null);
  await assert.rejects(
    adminService.modifyScholarship('missing', { title: 'B' }),
    error => error.statusCode === 404,
  );
});

test('bậc học admin gửi lên được ghi là admin xác nhận; không gửi bậc thì không đụng nguồn', async () => {
  const calls = recordingModel({ id: 's1' });
  await adminService.addScholarship({ title: 'A', degree: 'PhD' });
  await adminService.modifyScholarship('s1', { degree: 'Master' });
  await adminService.modifyScholarship('s1', { title: 'B' });
  assert.equal(calls[0][1].degree_source, 'admin');
  assert.equal(calls[1][2].degree_source, 'admin');
  assert.equal('degree_source' in calls[2][2], false);
});

test('tạo / sửa học bổng: quốc tịch và tuổi tối đa admin nhập được chuyển nguyên xuống model', async () => {
  const calls = recordingModel({ id: 's1' });

  await adminService.addScholarship({ title: 'A', eligible_nationalities: ['VN'], max_age: 35 });
  await adminService.modifyScholarship('s1', { eligible_nationalities: null, max_age: null });

  assert.deepEqual(calls[0][1].eligible_nationalities, ['VN']);
  assert.equal(calls[0][1].max_age, 35);
  assert.deepEqual(calls[1][2], { eligible_nationalities: null, max_age: null });
});

test('admin mở khóa đăng nhập: xóa trạng thái khóa và trả user với trạng thái đã về 0', async () => {
  const resets = [];
  modelRef.current = { findUserById: async id => ({ id, email: 'a@b.com', login_lock_level: 3, login_locked_until: null, login_blocked_at: new Date() }) };
  loginLockModelRef.current = { reset: async id => { resets.push(id); } };

  const user = await adminService.unlockLogin('u1');

  assert.deepEqual(resets, ['u1']);
  assert.equal(user.login_lock_level, 0);
  assert.equal(user.login_blocked_at, null);
});

test('admin mở khóa đăng nhập: không thấy user thì 404, không đụng bộ khóa', async () => {
  let touched = false;
  modelRef.current = { findUserById: async () => null };
  loginLockModelRef.current = { reset: async () => { touched = true; } };

  await assert.rejects(adminService.unlockLogin('ghost'), error => error.statusCode === 404);
  assert.equal(touched, false);
});
