import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

import { demoAlertResponse, demoNewMatches } from '~/utils/demo/demoAlerts.js';

const getAll = () => demoAlertResponse('GET', '/alerts').data;

describe('demoAlerts', () => {
  it('đường dẫn khác → null', () => {
    assert.equal(demoAlertResponse('GET', '/saved'), null);
    assert.equal(demoAlertResponse('GET', '/alerts/al1'), null);
  });

  it('thêm: trống 400, trùng 409, quá 5 thì 409', () => {
    const post = (filters) => demoAlertResponse('POST', '/alerts', { filters });

    assert.equal(post({}).status, 400);
    assert.equal(post({ country: 'Japan', degree: 'Master' }).status, 409);
    ['USA', 'France', 'Canada'].forEach((country) => assert.equal(post({ country }).data.enabled, true));
    assert.equal(getAll().length, 5);
    assert.match(post({ country: 'China' }).error, /Tối đa 5/);
  });

  it('bật tắt, xóa; xóa xong thông báo cũ có alert null', () => {
    assert.equal(demoNewMatches()[0].alert.id, 'al1');
    assert.equal(demoAlertResponse('PATCH', '/alerts/al1', { enabled: false }).data.enabled, false);
    assert.equal(demoAlertResponse('DELETE', '/alerts/al1').data, null);
    assert.equal(demoAlertResponse('DELETE', '/alerts/al1').status, 404);
    assert.equal(demoNewMatches()[0].alert, null);
    assert.equal(demoNewMatches()[1].days_left, null);
  });

  it('có thông báo mức 2 hợp hồ sơ kèm lý do dạng mảng chuỗi', () => {
    const level2 = demoNewMatches().find((item) => item.match_level === 2);
    assert.ok(level2);
    assert.equal(level2.alert, null);
    assert.ok(Array.isArray(level2.match_reasons) && level2.match_reasons.length > 0);
  });
});
