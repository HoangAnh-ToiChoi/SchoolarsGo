// Bản rút gọn của ScholarGo-api/src/utils/deadline.js (luật hạn nộp giải thích đầy đủ ở đó): sửa một bên thì sửa cả bên kia
const TIMEZONE = 'Asia/Ho_Chi_Minh';
// Chuỗi có múi giờ: "…Z" hoặc "…+07:00" ở cuối
const HAS_TIMEZONE = /(?:z|[+-]\d{2}:?\d{2})$/i;
const VN_TODAY_SQL = `(now() AT TIME ZONE '${TIMEZONE}')::date`;

function vnDay(date) {
  return new Intl.DateTimeFormat('en-CA', { timeZone: TIMEZONE }).format(date);
}

/** Hạn nộp form gửi lên → ngày lịch VN ghi vào cột; rỗng → null. */
function toStoredDeadline(input) {
  if (!input) return null;
  const text = String(input);
  return HAS_TIMEZONE.test(text) ? vnDay(new Date(text)) : text.slice(0, 10);
}

/** Điều kiện "còn hạn": hạn chưa rõ hoặc ngày hạn >= hôm nay giờ VN. */
function openDeadlineSql(column = 'deadline') {
  return `(${column} IS NULL OR ${column} >= ${VN_TODAY_SQL})`;
}

/** Ngày giờ VN của cột TIMESTAMP không múi giờ (DB lưu giờ UTC). */
function utcToVnSql(column) {
  return `(${column} AT TIME ZONE 'UTC' AT TIME ZONE '${TIMEZONE}')`;
}

export { TIMEZONE, VN_TODAY_SQL, toStoredDeadline, openDeadlineSql, utcToVnSql };
