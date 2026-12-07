import test from 'node:test';
import assert from 'node:assert/strict';

import { buildCvUpdatePayload } from './buildCvUpdatePayload.js';

test('chỉ gửi các dòng được tick và bỏ qua dòng không tick kể cả khi dòng không tick đang rỗng', () => {
  const rows = [
    { key: 'gpa', value: '3.75', checked: true },
    { key: 'birth_year', value: '', checked: false },
    { key: 'major', value: '  Data Science ', checked: true },
    { key: 'certificates', value: [{ _id: 'cert-1', type: 'TOEIC', score: '850', level: '' }], checked: true },
    { key: 'experience', value: '', checked: false },
  ];

  const { errors, payload } = buildCvUpdatePayload(rows, 2026);
  assert.deepEqual(errors, {});
  assert.deepEqual(payload, {
    gpa: 3.75,
    major: 'Data Science',
    certificates: [{ type: 'TOEIC', score: 850 }],
  });
  assert.equal('birth_year' in payload, false);
  assert.equal('experience' in payload, false);
});

test('báo lỗi khi không tick dòng nào hoặc dòng được tick sai miền giá trị', () => {
  const none = buildCvUpdatePayload([{ key: 'gpa', value: '3.5', checked: false }], 2026);
  assert.equal(none.payload, null);
  assert.ok(none.errors._form);

  const badGpa = buildCvUpdatePayload([{ key: 'gpa', value: '4.5', checked: true }], 2026);
  assert.equal(badGpa.payload, null);
  assert.ok(badGpa.errors.gpa);

  const negativeCertScore = buildCvUpdatePayload([
    { key: 'certificates', value: [{ type: 'IELTS', score: '-1', level: '' }], checked: true },
  ], 2026);
  assert.equal(negativeCertScore.payload, null);
  assert.ok(negativeCertScore.errors.certificates);

  const missingScoreAndLevel = buildCvUpdatePayload([
    { key: 'certificates', value: [{ type: 'JLPT', score: '', level: '' }], checked: true },
  ], 2026);
  assert.equal(missingScoreAndLevel.payload, null);
  assert.ok(missingScoreAndLevel.errors.certificates);
});
