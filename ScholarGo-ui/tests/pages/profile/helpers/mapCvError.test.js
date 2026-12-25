import test from 'node:test';
import assert from 'node:assert/strict';

import { mapCvError } from '~/pages/profile/helpers/mapCvError.js';

test('ánh xạ đủ các mã lỗi 422, 400, 429, 502, 503 và bật nút thử lại', () => {
  const err422 = mapCvError({ status: 422, code: 'CV_SCANNED' });
  assert.equal(err422.status, 422);
  assert.equal(err422.canRetry, true);
  assert.match(err422.message, /scan/i);

  const err400 = mapCvError({ status: 400, code: 'CV_INVALID_FILE', message: 'File không phải PDF hoặc DOCX hợp lệ' });
  assert.equal(err400.status, 400);
  assert.equal(err400.canRetry, true);

  const err429 = mapCvError({ status: 429, code: 'TOO_MANY_REQUESTS' });
  assert.equal(err429.status, 429);
  assert.equal(err429.canRetry, true);
  assert.match(err429.title, /hết lượt/i);

  const err502 = mapCvError({ status: 502, code: 'AI_BAD_RESPONSE' });
  assert.equal(err502.status, 502);
  assert.equal(err502.canRetry, true);

  const err503 = mapCvError({ status: 503, code: 'AI_UNAVAILABLE' });
  assert.equal(err503.status, 503);
  assert.equal(err503.canRetry, true);
});
