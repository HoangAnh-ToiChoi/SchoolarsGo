import test from 'node:test';
import assert from 'node:assert/strict';

import { buildCvDiffRows } from './buildCvDiffRows.js';

test('ghép cột Hiện tại từ profile và chỉ tick sẵn các trường CV đọc được', () => {
  const profile = {
    gpa: 3.2,
    certificates: [{ type: 'IELTS', score: 6.5 }],
    current_degree: 'Bachelor',
  };
  const draft = {
    gpa: 3.6,
    certificates: [{ type: 'TOEIC', score: 850 }],
    major: 'Computer Science',
  };

  const rows = buildCvDiffRows(profile, draft);
  const byKey = Object.fromEntries(rows.map((r) => [r.key, r]));

  assert.equal(byKey.gpa.currentDisplay, '3.2');
  assert.equal(byKey.gpa.value, '3.6');
  assert.equal(byKey.gpa.checked, true);

  assert.equal(byKey.certificates.currentDisplay, 'IELTS 6.5');
  assert.equal(byKey.certificates.checked, true);
  assert.ok(byKey.certificates.value[0]._id);

  assert.equal(byKey.current_degree.currentDisplay, 'Cử nhân (Bachelor)');
  assert.equal(byKey.current_degree.checked, false);

  assert.equal(byKey.birth_year.currentDisplay, 'Chưa có');
  assert.equal(byKey.birth_year.checked, false);

  assert.equal(byKey.major.value, 'Computer Science');
  assert.equal(byKey.major.checked, true);
});
