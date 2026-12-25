import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

import { buildEligibilityRows } from '~/pages/scholarshipDetail/helpers/buildEligibilityRows.js';

describe('buildEligibilityRows', () => {
  it('đạt / thiếu / chưa rõ ra đúng nhãn, tông màu và chi tiết', () => {
    const rows = buildEligibilityRows([
      { criterion: 'ielts', status: 'pass', need: '6.5', have: '7.0' },
      { criterion: 'gpa', status: 'fail', need: '3.5/4', have: '3.4/4' },
      { criterion: 'nationality', status: 'unknown', need: null, have: 'VN' },
      { criterion: 'maxAge', status: 'unknown', need: 'tối đa 35 tuổi', have: null },
    ]);

    assert.deepEqual(rows, [
      { criterion: 'ielts', label: 'IELTS', statusLabel: 'Đạt', tone: 'open', detail: 'Yêu cầu: 6.5 · Hồ sơ: 7.0' },
      { criterion: 'gpa', label: 'GPA', statusLabel: 'Thiếu', tone: 'urgent', detail: 'Yêu cầu: 3.5/4 · Hồ sơ: 3.4/4' },
      { criterion: 'nationality', label: 'Quốc tịch', statusLabel: 'Chưa rõ', tone: 'neutral', detail: 'Học bổng không ghi yêu cầu' },
      { criterion: 'maxAge', label: 'Tuổi', statusLabel: 'Chưa rõ', tone: 'neutral', detail: 'Yêu cầu: tối đa 35 tuổi · Hồ sơ chưa có thông tin này' },
    ]);
  });

  it('quốc tịch hiện tên nước thay mã ISO; mã lạ giữ nguyên', () => {
    const [row] = buildEligibilityRows([{ criterion: 'nationality', status: 'fail', need: 'VN, LA, XK', have: 'GB' }]);

    assert.equal(row.detail, 'Yêu cầu: Việt Nam, Lào, Kosovo · Hồ sơ: Vương quốc Anh');
  });

  it('tiêu chí hoặc trạng thái lạ không làm vỡ trang: giữ tên gốc, coi như chưa rõ', () => {
    const [row] = buildEligibilityRows([{ criterion: 'income', status: 'maybe', need: 'x', have: 'y' }]);

    assert.equal(row.label, 'income');
    assert.equal(row.statusLabel, 'Chưa rõ');
    assert.equal(row.tone, 'neutral');
  });

  it('không có dữ liệu thì mảng rỗng', () => {
    assert.deepEqual(buildEligibilityRows(), []);
  });
});
