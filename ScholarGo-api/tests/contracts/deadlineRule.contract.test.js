import test from 'node:test';
import assert from 'node:assert/strict';

import {
  daysLeft,
  expiredDeadlineSql,
  isDeadlineOpen,
  openDeadlineFilter,
  openDeadlineSql,
  toStoredDeadline,
  VN_TODAY_SQL,
} from '~/utils/deadline.js';

// Luật: hạn D mở tới hết 23:59 ngày D giờ VN. Mọi thời điểm dựng bằng ISO có "Z" nên không phụ thuộc múi giờ máy chạy test
const DAY = '2026-12-10';
const MOMENTS = [
  { label: '06:59 VN ngày D', now: new Date('2026-12-09T23:59:00Z'), open: true },
  { label: '07:01 VN ngày D (trước đây hạn admin biến mất lúc này)', now: new Date('2026-12-10T00:01:00Z'), open: true },
  { label: '23:59 VN ngày D', now: new Date('2026-12-10T16:59:00Z'), open: true },
  { label: '00:01 VN ngày D+1', now: new Date('2026-12-10T17:01:00Z'), open: false },
];
// Dạng chuẩn (admin, Supabase trả về), dạng pg, và dạng cũ ingestion ghi trên máy UTC: cùng nghĩa là ngày D
const STORED = ['2026-12-10T00:00:00', '2026-12-10 00:00:00', '2026-12-10T23:59:59', DAY];
// Múi giờ máy chạy: kết quả phải giống nhau trên máy UTC (CI, Railway) và máy dev +7
const MACHINE_ZONES = ['UTC', 'Asia/Ho_Chi_Minh', 'Asia/Tokyo', 'America/New_York'];

/** Mô phỏng phép so của Postgres: cột TIMESTAMP >= 'YYYY-MM-DD' (ngày được hiểu là 00:00:00). */
function postgresGte(stored, filter) {
  const day = filter.split('deadline.gte.')[1];
  const storedText = stored.replace(' ', 'T');
  const value = storedText.length === 10 ? `${storedText}T00:00:00` : storedText;
  return value >= `${day}T00:00:00`;
}

test('bảng mốc: hạn D mở từ đầu tới hết ngày D giờ VN, đóng từ 00:00 D+1, mọi dạng lưu, mọi múi giờ máy', () => {
  const originalTz = process.env.TZ;
  for (const zone of MACHINE_ZONES) {
    process.env.TZ = zone;
    for (const { label, now, open } of MOMENTS) {
      for (const stored of STORED) {
        const where = `${zone} · ${label} · ${stored}`;
        assert.equal(isDeadlineOpen(stored, now), open, `JS ${where}`);
        assert.equal(postgresGte(stored, openDeadlineFilter(now)), open, `PostgREST ${where}`);
      }
    }
  }
  if (originalTz === undefined) delete process.env.TZ;
  else process.env.TZ = originalTz;
});

test('hạn NULL luôn mở', () => {
  assert.equal(isDeadlineOpen(null, MOMENTS[3].now), true);
  assert.equal(isDeadlineOpen(undefined), true);
  assert.ok(openDeadlineFilter().startsWith('deadline.is.null,'));
});

test('bộ lọc Supabase so với NGÀY hôm nay giờ VN, không với thời điểm UTC', () => {
  assert.equal(openDeadlineFilter(new Date('2026-12-09T23:59:00Z')), 'deadline.is.null,deadline.gte.2026-12-10');
  assert.equal(openDeadlineFilter(new Date('2026-12-10T17:01:00Z')), 'deadline.is.null,deadline.gte.2026-12-11');
});

test('SQL thô: "hôm nay" tính bằng now() AT TIME ZONE VN (không phụ thuộc timezone phiên), so >= ngày', () => {
  assert.equal(VN_TODAY_SQL, "(now() AT TIME ZONE 'Asia/Ho_Chi_Minh')::date");
  assert.equal(openDeadlineSql(), `(deadline IS NULL OR deadline >= ${VN_TODAY_SQL})`);
  assert.equal(openDeadlineSql('s.deadline'), `(s.deadline IS NULL OR s.deadline >= ${VN_TODAY_SQL})`);
  assert.equal(expiredDeadlineSql(), `(deadline IS NOT NULL AND deadline < ${VN_TODAY_SQL})`);
});

test('chuẩn hóa mọi kiểu đầu vào về ngày lịch VN để ghi', () => {
  const cases = [
    [new Date('2026-12-09T17:00:00Z'), DAY, 'Date: 0h VN ngày D'],
    [new Date('2026-12-09T16:59:59Z'), '2026-12-09', 'Date: 23:59:59 VN ngày D-1'],
    ['2026-12-09T17:00:00.000Z', DAY, 'ISO có Z (form admin)'],
    ['2026-12-10T00:00:00+07:00', DAY, 'ISO có +07:00'],
    ['2026-12-10T09:00:00-0500', DAY, 'ISO có -0500 (21:00 VN ngày D)'],
    ['2026-12-10T00:00:00', DAY, 'ISO không múi giờ = đã là giờ VN'],
    ['2026-12-10 00:00:00', DAY, 'dạng pg'],
    [DAY, DAY, 'chỉ có ngày'],
  ];
  for (const [input, expected, label] of cases) assert.equal(toStoredDeadline(input), expected, label);
  assert.equal(toStoredDeadline(null), null);
  assert.equal(toStoredDeadline(undefined), null);
  assert.equal(toStoredDeadline(''), null);
});

test('số ngày còn lại tính theo ngày lịch VN', () => {
  assert.equal(daysLeft(DAY, new Date('2026-12-09T23:59:00Z')), 0);
  assert.equal(daysLeft(DAY, new Date('2026-12-08T16:59:00Z')), 2, '23:59 VN ngày 08/12 → còn 2 ngày');
  assert.equal(daysLeft('2026-12-10T23:59:59', new Date('2026-12-10T17:01:00Z')), -1);
});
