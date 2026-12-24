import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

import { getNotificationPrefNotice, resolvePreferenceValue } from '~/pages/profile/helpers/getNotificationPrefNotice.js';

describe('resolvePreferenceValue', () => {
  it('dùng giá trị boolean từ hồ sơ khi có và rơi về defaultValue khi thiếu', () => {
    assert.equal(resolvePreferenceValue({ ai_consent: true }, { key: 'ai_consent', defaultValue: false }), true);
    assert.equal(resolvePreferenceValue({}, { key: 'ai_consent', defaultValue: true }), true);
    assert.equal(resolvePreferenceValue(null, { key: 'ai_consent', defaultValue: false }), false);
  });
});

describe('getNotificationPrefNotice', () => {
  it('nhắc khi "hợp hồ sơ" đang bật kênh mà quyền AI đã tắt', () => {
    assert.match(getNotificationPrefNotice({ profile: 'digest' }, { ai_consent: false }), /Cho phép AI phân tích hồ sơ/);
    assert.match(getNotificationPrefNotice({ profile: 'instant' }, {}), /Cho phép AI phân tích hồ sơ/);
  });

  it('không hiện lưu ý khi "hợp hồ sơ" tắt, đã có quyền AI, hoặc chưa tải xong kênh', () => {
    assert.equal(getNotificationPrefNotice({ profile: 'off' }, { ai_consent: false }), '');
    assert.equal(getNotificationPrefNotice({ profile: 'digest' }, { ai_consent: true }), '');
    assert.equal(getNotificationPrefNotice(undefined, { ai_consent: false }), '');
  });
});
