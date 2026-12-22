import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

import { getNotificationPrefNotice, resolvePreferenceValue } from '~/pages/profile/helpers/getNotificationPrefNotice.js';

describe('resolvePreferenceValue', () => {
  it('dùng giá trị boolean từ hồ sơ khi có và rơi về defaultValue khi thiếu', () => {
    assert.equal(resolvePreferenceValue({ email_digest: false }, { key: 'email_digest', defaultValue: true }), false);
    assert.equal(resolvePreferenceValue({}, { key: 'email_digest', defaultValue: true }), true);
    assert.equal(resolvePreferenceValue(null, { key: 'match_alerts', defaultValue: false }), false);
  });
});

describe('getNotificationPrefNotice', () => {
  it('nhắc bật quyền AI khi đã bật match_alerts nhưng ai_consent đang tắt', () => {
    assert.match(getNotificationPrefNotice({ match_alerts: true, ai_consent: false }), /Cho phép AI phân tích hồ sơ/);
    assert.match(getNotificationPrefNotice({ match_alerts: true }), /Cho phép AI phân tích hồ sơ/);
  });

  it('không hiện lưu ý khi match_alerts tắt hoặc đã bật cả hai', () => {
    assert.equal(getNotificationPrefNotice({ match_alerts: false, ai_consent: false }), '');
    assert.equal(getNotificationPrefNotice({ match_alerts: true, ai_consent: true }), '');
    assert.equal(getNotificationPrefNotice({}), '');
  });
});
