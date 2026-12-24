import test from 'node:test';
import assert from 'node:assert/strict';

import {
  canonicalCountry,
  canonicalCoverage,
  degreeSatisfies,
  isSameCountry,
  toCountryValue,
  toCoverageValue,
} from '~/utils/scholarship/scholarshipVocabulary.js';
import { applyScholarshipFilters } from '~/utils/scholarship/scholarshipFilter.js';
import { parseSearch } from '~/utils/scholarship/scholarshipSearch.js';
import { COVERAGES } from '~/constants/scholarshipVocabulary.js';
import { addDays, vnToday } from '~/utils/deadline.js';
import recommendMatchService from '~/services/recommend/recommendMatch.service.js';

test('nước: mọi cách viết (Anh, Việt, viết tắt, hoa thường, dấu chấm) → tên chuẩn lưu trong DB', () => {
  const table = {
    'United Kingdom': ['UK', 'u.k.', 'Anh', 'Vương quốc Anh', 'vuong quoc anh', 'Britain', 'Great Britain', 'England', 'United Kingdom'],
    'United States': ['USA', 'US', 'Mỹ', 'Hoa Kỳ', 'America', 'united states'],
    Vietnam: ['Việt Nam', 'Viet Nam', 'VIETNAM', 'vietnam'],
    Japan: ['Nhật Bản', 'Nhật', 'japan'],
    'South Korea': ['Hàn Quốc', 'Korea'],
    Australia: ['Úc'],
    Germany: ['Đức'],
  };
  for (const [canonical, spellings] of Object.entries(table)) {
    for (const spelling of spellings) assert.equal(canonicalCountry(spelling), canonical, spelling);
  }
  assert.equal(canonicalCountry('Mongolia'), null);
  assert.equal(canonicalCountry(null), null);
});

test('ghi nước: nhận ra thì ghi tên chuẩn, không nhận ra thì giữ chữ đã gõ', () => {
  assert.equal(toCountryValue('  UK '), 'United Kingdom');
  assert.equal(toCountryValue(' Mongolia '), 'Mongolia');
  assert.equal(toCountryValue(null), null);
});

test('mức tài trợ: cách viết của ingestion và form → giá trị enum bộ lọc', () => {
  const table = {
    Tuition: ['Tuition Only', 'tuition only', 'Tuition waiver', 'Học phí', 'Tuition'],
    Full: ['Fully Funded', 'Full', 'Toàn phần'],
    Partial: ['Partial', 'Bán phần', 'partial funding'],
    Stipend: ['Stipend', 'Sinh hoạt phí'],
    Accommodation: ['Accommodation', 'Housing'],
  };
  for (const [canonical, spellings] of Object.entries(table)) {
    for (const spelling of spellings) assert.equal(canonicalCoverage(spelling), canonical, spelling);
  }
  assert.deepEqual([...COVERAGES], ['Full', 'Partial', 'Tuition', 'Stipend', 'Accommodation']);
  assert.equal(toCoverageValue('Up to 50% of fees'), 'Up to 50% of fees');
});

test('bậc học: mong muốn Master nhận học bổng Master và Any; mong muốn Any/trống nhận mọi bậc', () => {
  assert.equal(degreeSatisfies('Master', 'Master'), true);
  assert.equal(degreeSatisfies('Any', 'Master'), true);
  assert.equal(degreeSatisfies('PhD', 'Master'), false);
  assert.equal(degreeSatisfies('PhD', 'Any'), true);
  assert.equal(degreeSatisfies('PhD', null), true);
});

test('isSameCountry: "UK" khớp "United Kingdom"; nước ngoài danh sách so chữ', () => {
  assert.equal(isSameCountry('United Kingdom', 'UK'), true);
  assert.equal(isSameCountry('United Kingdom', 'Anh'), true);
  assert.equal(isSameCountry('United States', 'UK'), false);
  assert.equal(isSameCountry('Mongolia', 'mongolia'), true);
});

// Bộ lọc giả ghi lại lời gọi, kiểm luật lọc trang chủ / theo dõi bộ lọc
function recordingQuery() {
  const calls = [];
  const builder = new Proxy({}, {
    get(_, method) {
      return (...args) => {
        calls.push([method, ...args]);
        return builder;
      };
    },
  });
  return { calls, builder };
}

test('lọc bậc Master gồm cả học bổng Any; lọc Any (nhãn "Tất cả") không giới hạn bậc', () => {
  const master = recordingQuery();
  applyScholarshipFilters(master.builder, { degree: 'Master' });
  assert.deepEqual(master.calls, [['or', 'degree.eq.Master,degree.eq.Any']]);
  const any = recordingQuery();
  applyScholarshipFilters(any.builder, { degree: 'Any' });
  assert.deepEqual(any.calls, []);
});

test('lọc nước "UK" so với tên chuẩn; lọc mức tài trợ dùng giá trị chuẩn', () => {
  const { calls, builder } = recordingQuery();
  applyScholarshipFilters(builder, { country: 'UK', coverage: 'Tuition' });
  assert.deepEqual(calls, [['ilike', 'country', '%United Kingdom%'], ['eq', 'coverage', 'Tuition']]);
});

test('trong nước / du học so tên Việt Nam không phân biệt hoa thường', () => {
  const domestic = recordingQuery();
  applyScholarshipFilters(domestic.builder, { scope: 'domestic' });
  assert.deepEqual(domestic.calls, [['or', 'country.ilike."Vietnam",country.ilike."Viet Nam",country.ilike."Việt Nam"']]);
  const international = recordingQuery();
  applyScholarshipFilters(international.builder, { scope: 'international' });
  assert.deepEqual(international.calls.map(([m, c, op]) => [m, c, op]), [
    ['not', 'country', 'ilike'], ['not', 'country', 'ilike'], ['not', 'country', 'ilike'],
  ]);
});

test('gợi ý: hồ sơ "UK" / "Anh" được điểm quốc gia với học bổng "United Kingdom"', () => {
  for (const typed of ['UK', 'Anh', 'Vương quốc Anh', 'United Kingdom']) {
    const fit = recommendMatchService.ruleFit({ target_country: typed }, { country: 'United Kingdom' });
    assert.equal(fit.breakdown.country, 1, typed);
  }
  const other = recommendMatchService.ruleFit({ target_country: 'UK' }, { country: 'United States' });
  assert.equal(other.breakdown.country, 0);
});

test('gợi ý: điểm thời hạn đếm theo ngày lịch VN (hạn dạng ngày từ recommend.findCandidates)', () => {
  const inTenDays = addDays(vnToday(), 10);
  const fit = recommendMatchService.ruleFit({}, { deadline: inTenDays });
  assert.equal(fit.breakdown.timing, 0.6);
  assert.ok(fit.reasons.includes('Còn 10 ngày đến hạn nộp'));
  const lastDay = recommendMatchService.ruleFit({}, { deadline: vnToday() });
  assert.equal(lastDay.breakdown.timing, 0, 'hôm nay là ngày cuối: không cộng điểm thời hạn');
});

test('ô tìm kiếm: từ tiếng Việt (có dấu hoặc không) đổi sang nước / bậc học / mức tài trợ chuẩn, bỏ từ đệm', () => {
  const empty = { countries: [], degrees: [], coverages: [], text: '' };
  assert.deepEqual(parseSearch('Nhật'), { ...empty, countries: ['Japan'] });
  assert.deepEqual(parseSearch('nhat'), { ...empty, countries: ['Japan'] });
  assert.deepEqual(parseSearch('học bổng Nhật thạc sĩ'), { ...empty, countries: ['Japan'], degrees: ['Master'] });
  assert.deepEqual(parseSearch('tiến sĩ ở úc toàn phần'), { ...empty, countries: ['Australia'], degrees: ['PhD'], coverages: ['Full'] });
  assert.deepEqual(parseSearch('học bổng'), empty);
});

test('ô tìm kiếm: chữ không nhận ra giữ nguyên để so tên; một âm tiết dễ trùng ("cập nhật", "y khoa", "đại học tokyo") không thành bộ lọc', () => {
  const empty = { countries: [], degrees: [], coverages: [], text: '' };
  assert.deepEqual(parseSearch('Cambridge'), { ...empty, text: 'Cambridge' });
  assert.deepEqual(parseSearch('cập nhật'), { ...empty, text: 'cập nhật' });
  assert.deepEqual(parseSearch('y khoa'), { ...empty, text: 'y khoa' });
  assert.deepEqual(parseSearch('đại học tokyo'), { ...empty, text: 'đại học tokyo' });
  assert.deepEqual(parseSearch('Harvard Japan'), { ...empty, countries: ['Japan'], text: 'Harvard' });
});

test('lọc theo ô tìm kiếm: nước / mức tài trợ so cột chuẩn, bậc học gồm cả Any, phần chữ còn lại so tên + đơn vị cấp', () => {
  const vi = recordingQuery();
  applyScholarshipFilters(vi.builder, { search: 'học bổng Nhật thạc sĩ toàn phần' });
  assert.deepEqual(vi.calls, [['in', 'country', ['Japan']], ['in', 'degree', ['Master', 'Any']], ['in', 'coverage', ['Full']]]);

  const name = recordingQuery();
  applyScholarshipFilters(name.builder, { search: 'Cambridge' });
  assert.deepEqual(name.calls, [['or', 'title.ilike."%Cambridge%",provider.ilike."%Cambridge%"']]);

  const onlyStopwords = recordingQuery();
  applyScholarshipFilters(onlyStopwords.builder, { search: 'học bổng' });
  assert.deepEqual(onlyStopwords.calls, []);
});
