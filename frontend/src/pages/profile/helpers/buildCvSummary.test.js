import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

import { buildCvSummary } from '~/pages/profile/helpers';

describe('buildCvSummary', () => {
  it('chỉ liệt kê trường AI đọc được, theo thứ tự CV_FIELDS_META, kèm nhãn tiếng Việt', () => {
    const { rows } = buildCvSummary({ major: 'Computer Science', gpa: 3.4, birth_year: undefined, experience: null });
    assert.deepEqual(rows, [
      { key: 'gpa', label: 'GPA (thang 4.0)', value: '3.4' },
      { key: 'major', label: 'Ngành học hiện tại', value: 'Computer Science' },
    ]);
  });

  it('chứng chỉ có điểm hoặc chỉ có mức ghép thành một dòng; bậc học dùng nhãn tiếng Việt', () => {
    const { rows } = buildCvSummary({
      certificates: [{ type: 'IELTS', score: 7 }, { type: 'CEFR', level: 'B1' }],
      current_degree: 'Master',
    });
    assert.equal(rows.find((row) => row.key === 'certificates').value, 'IELTS 7, CEFR B1');
    assert.equal(rows.find((row) => row.key === 'current_degree').value, 'Thạc sĩ (Master)');
  });

  it('trả lĩnh vực và kỹ năng để hiện chip; thiếu thì là mảng rỗng', () => {
    const summary = buildCvSummary({ fields: ['Data Science'], skills: ['Python'] });
    assert.deepEqual(summary.fields, ['Data Science']);
    assert.deepEqual(summary.skills, ['Python']);
    assert.deepEqual(buildCvSummary(), { rows: [], fields: [], skills: [] });
  });
});
