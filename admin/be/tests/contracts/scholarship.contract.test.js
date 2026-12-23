import test from 'node:test';
import assert from 'node:assert/strict';

import { mockService, srcUrl } from './helpers/mockService.js';

const modelRef = mockService(srcUrl('models/scholarship.model.js'));
const { default: scholarshipService } = await import('~/services/scholarship.service.js');

function recordingModel(result) {
  const calls = [];
  modelRef.current = {
    async create(data) {
      calls.push(['create', data]);
      return result;
    },
    async update(id, data) {
      calls.push(['update', id, data]);
      return result;
    },
  };
  return calls;
}

test('R25 tạo học bổng: hạn ISO 17:00Z (0h VN hôm sau) ghi thành ngày VN', async () => {
  const calls = recordingModel({ id: 's1' });
  await scholarshipService.create({ title: 'A', deadline: '2026-12-01T17:00:00.000Z' });
  const [, data] = calls[0];
  assert.equal(data.deadline, '2026-12-02');
});

test('R25 sửa học bổng: hạn ISO đổi về ngày VN; hạn null và không gửi hạn giữ nguyên', async () => {
  const calls = recordingModel({ id: 's1' });
  await scholarshipService.update('s1', { deadline: '2026-12-01T16:59:00.000Z' });
  await scholarshipService.update('s1', { deadline: null });
  await scholarshipService.update('s1', { title: 'B' });
  assert.equal(calls[0][2].deadline, '2026-12-01');
  assert.equal(calls[1][2].deadline, null);
  assert.equal('deadline' in calls[2][2], false);
});

test('admin gõ nước / mức tài trợ tự do ("UK", "Tuition Only") → ghi giá trị chuẩn; không gửi thì không đụng', async () => {
  const calls = recordingModel({ id: 's1' });
  await scholarshipService.create({ title: 'A', country: 'UK', coverage: 'Tuition Only' });
  await scholarshipService.update('s1', { country: 'Việt Nam', coverage: 'Học bổng riêng' });
  await scholarshipService.update('s1', { title: 'B' });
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
    scholarshipService.update('missing', { title: 'B' }),
    error => error.statusCode === 404,
  );
});

test('bậc học admin gửi lên được ghi là admin xác nhận; không gửi bậc thì không đụng nguồn', async () => {
  const calls = recordingModel({ id: 's1' });
  await scholarshipService.create({ title: 'A', degree: 'PhD' });
  await scholarshipService.update('s1', { degree: 'Master' });
  await scholarshipService.update('s1', { title: 'B' });
  assert.equal(calls[0][1].degree_source, 'admin');
  assert.equal(calls[1][2].degree_source, 'admin');
  assert.equal('degree_source' in calls[2][2], false);
});

test('tạo / sửa học bổng: quốc tịch và tuổi tối đa admin nhập được chuyển nguyên xuống model', async () => {
  const calls = recordingModel({ id: 's1' });

  await scholarshipService.create({ title: 'A', eligible_nationalities: ['VN'], max_age: 35 });
  await scholarshipService.update('s1', { eligible_nationalities: null, max_age: null });

  assert.deepEqual(calls[0][1].eligible_nationalities, ['VN']);
  assert.equal(calls[0][1].max_age, 35);
  assert.deepEqual(calls[1][2], { eligible_nationalities: null, max_age: null });
});
