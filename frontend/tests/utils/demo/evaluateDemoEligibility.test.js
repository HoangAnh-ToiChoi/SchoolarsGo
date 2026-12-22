import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

import { DEMO_PROFILE, DEMO_SCHOLARSHIPS } from '~/utils/demo/demoData.js';
import { evaluateDemoEligibility } from '~/utils/demo/evaluateDemoEligibility.js';

const YEAR = 2026;
const bySlug = (slug) => DEMO_SCHOLARSHIPS.find((s) => s.slug === slug);
const evaluate = (scholarship, profile = DEMO_PROFILE) => evaluateDemoEligibility(profile, scholarship, YEAR);
const rows = (result) => result.checks.map(({ criterion, status, need, have }) => [criterion, status, need, have]);

describe('evaluateDemoEligibility', () => {
  it('Chevening: đạt đủ 5 tiêu chí, "Hồ sơ" lấy đúng từ DEMO_PROFILE', () => {
    const result = evaluate(bySlug('chevening-scholarship'));

    assert.equal(result.overall, 'eligible');
    assert.deepEqual(rows(result), [
      ['degree', 'pass', 'Thạc sĩ', 'Thạc sĩ'],
      ['gpa', 'pass', '3.0/4', '3.4/4'],
      ['ielts', 'pass', '6.5', '6.5'],
      ['nationality', 'pass', 'VN', DEMO_PROFILE.nationality],
      ['maxAge', 'pass', 'tối đa 35 tuổi', `sinh năm ${DEMO_PROFILE.birth_year}`],
    ]);
  });

  it('Eiffel: thiếu bậc học và GPA đúng như dữ liệu học bổng', () => {
    const result = evaluate(bySlug('eiffel-excellence'));

    assert.equal(result.overall, 'ineligible');
    assert.deepEqual(rows(result).slice(0, 3), [
      ['degree', 'fail', 'Tiến sĩ', 'Thạc sĩ'],
      ['gpa', 'fail', '3.5/4', '3.4/4'],
      ['ielts', 'unknown', null, '6.5'],
    ]);
  });

  it('Vallet: bậc Đại học, GPA 3.2, không yêu cầu IELTS', () => {
    assert.deepEqual(rows(evaluate(bySlug('hoc-bong-vallet'))).slice(0, 3), [
      ['degree', 'fail', 'Đại học', 'Thạc sĩ'],
      ['gpa', 'pass', '3.2/4', '3.4/4'],
      ['ielts', 'unknown', null, '6.5'],
    ]);
  });

  it('bậc học từ nguồn chưa tin thì chỉ "Chưa rõ", kèm lời nhắc xem bài gốc', () => {
    const [degree] = evaluate(bySlug('hoc-bong-thap-sang-uoc-mo')).checks;

    assert.deepEqual(degree, { criterion: 'degree', status: 'unknown', need: 'Đại học (chưa chắc, xem bài gốc)', have: 'Thạc sĩ' });
  });

  it('"mọi bậc học" chỉ Đạt khi nguồn bậc học tin cậy, còn lại "Chưa rõ" (cùng luật backend)', () => {
    const [trusted] = evaluate({ degree: 'Any', degree_source: 'admin' }).checks;
    const [untrusted] = evaluate({ degree: 'Any', degree_source: 'body' }).checks;

    assert.deepEqual(trusted, { criterion: 'degree', status: 'pass', need: 'Mọi bậc học', have: 'Thạc sĩ' });
    assert.deepEqual(untrusted, { criterion: 'degree', status: 'unknown', need: 'Mọi bậc học (chưa chắc, xem bài gốc)', have: 'Thạc sĩ' });
  });

  it('mọi học bổng demo: có yêu cầu khi và chỉ khi dữ liệu học bổng ghi', () => {
    for (const scholarship of DEMO_SCHOLARSHIPS) {
      const needs = Object.fromEntries(evaluate(scholarship).checks.map((c) => [c.criterion, c.need]));
      const expected = {
        gpa: scholarship.min_gpa ? `${Number(scholarship.min_gpa).toFixed(1)}/4` : null,
        ielts: scholarship.min_ielts ? Number(scholarship.min_ielts).toFixed(1) : null,
        nationality: scholarship.eligible_nationalities?.join(', ') ?? null,
        maxAge: scholarship.max_age ? `tối đa ${scholarship.max_age} tuổi` : null,
      };

      assert.ok(needs.degree, scholarship.slug);
      assert.deepEqual({ ...needs, degree: undefined }, { ...expected, degree: undefined }, scholarship.slug);
    }
  });

  it('hồ sơ rỗng: mọi tiêu chí "Chưa rõ", trừ học bổng nhận mọi bậc', () => {
    const result = evaluate(bySlug('commonwealth-scholarship'), {});

    assert.equal(result.overall, 'unknown');
    assert.deepEqual(result.checks.map((c) => [c.status, c.have]), [
      ['pass', null], ['unknown', null], ['unknown', null], ['unknown', null], ['unknown', null],
    ]);
  });

  it('tuổi: sát ngưỡng thì "Chưa rõ", chắc chắn quá tuổi mới "Thiếu"', () => {
    const ageStatus = (birthYear) => evaluate({ degree: 'Any', degree_source: 'admin', max_age: 35 }, { birth_year: birthYear }).checks[4].status;

    assert.equal(ageStatus(1991), 'pass');
    assert.equal(ageStatus(1990), 'unknown');
    assert.equal(ageStatus(1989), 'fail');
  });

  it('quốc tịch ngoài danh sách thì "Thiếu"', () => {
    const result = evaluate({ degree: 'Any', eligible_nationalities: ['LA'] });

    assert.equal(result.checks[3].status, 'fail');
    assert.equal(result.overall, 'ineligible');
  });
});
