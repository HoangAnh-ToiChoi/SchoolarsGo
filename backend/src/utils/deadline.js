// Nhắc trước hạn nộp 14, 7 và 1 ngày. Mỗi mốc là một thông báo riêng.
const REMIND_DAYS = [1, 7, 14];
const DAY_MS = 864e5;
const TIMEZONE = 'Asia/Ho_Chi_Minh';

/** Ngày hôm nay theo giờ Việt Nam, dạng 'YYYY-MM-DD' (cột deadline lưu theo ngày địa phương). */
const vnToday = (now = new Date()) => new Intl.DateTimeFormat('en-CA', { timeZone: TIMEZONE }).format(now);

const addDays = (isoDate, days) => new Date(Date.parse(`${isoDate}T00:00:00Z`) + days * DAY_MS).toISOString().slice(0, 10);

// Chuỗi có múi giờ: "…Z" hoặc "…+07:00" / "…-0500" ở cuối
const HAS_TIMEZONE = /(?:z|[+-]\d{2}:?\d{2})$/i;

/**
 * Ngày lịch giờ VN của một hạn nộp, dạng 'YYYY-MM-DD'. Cột deadline lưu ngày địa phương không múi giờ ("2026-12-02T00:00:00")
 * nên lấy 10 ký tự đầu; giá trị có múi giờ (admin gửi ISO "2026-12-01T17:00:00Z" = 0h ngày 02/12 giờ VN) hoặc Date
 * thì đổi sang giờ VN trước (R25: trước đây cắt chuỗi nên lệch một ngày).
 */
function toVnDate(deadline) {
  if (deadline instanceof Date) return vnToday(deadline);
  const text = String(deadline);
  return HAS_TIMEZONE.test(text) ? vnToday(new Date(text)) : text.slice(0, 10);
}

/** Số ngày lịch còn lại tới hạn nộp (0 = hết hạn hôm nay). */
function daysBetween(todayIso, deadline) {
  const deadlineDay = Date.parse(`${toVnDate(deadline)}T00:00:00Z`);
  const today = Date.parse(`${todayIso}T00:00:00Z`);
  return Math.round((deadlineDay - today) / DAY_MS);
}

/*
 * LUẬT HẠN NỘP (nơi duy nhất biết cột scholarships.deadline nghĩa là gì):
 *   "Hạn 10/12" = còn nhận đơn tới hết 23:59 ngày 10/12 giờ VN, bất kể nguồn nào ghi.
 *   Cột TIMESTAMP không múi giờ lưu dạng chuẩn 'YYYY-MM-DD 00:00:00' = ngày lịch VN đó.
 *   Học bổng mở khi hạn NULL hoặc ngày hạn >= hôm nay giờ VN.
 * So "ngày >= ngày" thay vì so thời điểm: so với now() thì hạn lưu 00:00 bị ẩn lúc 07:00 VN (00:00 UTC) chính ngày hạn.
 * Dòng cũ lưu 'D 23:59:59' vẫn đọc đúng ngày D vì chỉ phần ngày được so.
 */

// "Hôm nay giờ VN" tính trong Postgres: now() có múi giờ nên kết quả không phụ thuộc timezone của phiên kết nối
const VN_TODAY_SQL = `(now() AT TIME ZONE '${TIMEZONE}')::date`;

/** Hạn nộp nhận từ admin / nguồn kéo (Date, ISO có hoặc không múi giờ, 'YYYY-MM-DD') → ngày ghi vào cột, rỗng → null. */
function toStoredDeadline(input) {
  if (input === null || input === undefined || input === '') return null;
  return toVnDate(input);
}

/** Số ngày lịch còn lại tính từ hôm nay giờ VN (0 = hôm nay là ngày cuối, âm = đã đóng). */
function daysLeft(deadline, now = new Date()) {
  const today = vnToday(now);
  return daysBetween(today, deadline);
}

/** Hạn này còn nhận đơn không (hạn chưa rõ coi là còn). */
function isDeadlineOpen(deadline, now = new Date()) {
  if (!deadline) return true;
  return daysLeft(deadline, now) >= 0;
}

/** Điều kiện "còn hạn" cho .or() của Supabase / PostgREST. */
function openDeadlineFilter(now = new Date()) {
  const today = vnToday(now);
  return `deadline.is.null,deadline.gte.${today}`;
}

/** Điều kiện "còn hạn" cho SQL thô qua pg; `column` đổi khi bảng có bí danh. */
function openDeadlineSql(column = 'deadline') {
  return `(${column} IS NULL OR ${column} >= ${VN_TODAY_SQL})`;
}

/** Điều kiện "đã quá hạn" (hạn rõ ràng và ngày hạn trước hôm nay giờ VN) cho SQL thô. */
function expiredDeadlineSql(column = 'deadline') {
  return `(${column} IS NOT NULL AND ${column} < ${VN_TODAY_SQL})`;
}

/** Mốc nhắc nhỏ nhất còn ≥ số ngày còn lại: còn 5 ngày → mốc 7. Ngoài 0–14 ngày → null. */
const milestoneFor = daysLeft => (daysLeft < 0 ? null : (REMIND_DAYS.find(d => daysLeft <= d) ?? null));

/** Thời điểm 0h thứ Hai tuần này theo giờ VN (ISO có múi giờ). */
function vnWeekStart(now = new Date()) {
  const today = vnToday(now);
  const weekday = new Date(`${today}T00:00:00Z`).getUTCDay();
  const daysSinceMonday = (weekday + 6) % 7;
  const monday = addDays(today, -daysSinceMonday);

  return `${monday}T00:00:00+07:00`;
}

/** Mốc thời gian (ms). Cột TIMESTAMP không múi giờ (scholarships.created_at) lưu giờ UTC, JS lại hiểu là giờ máy. */
function parseUtc(timestamp) {
  const withZone = HAS_TIMEZONE.test(timestamp) ? timestamp : `${timestamp}Z`;
  return Date.parse(withZone);
}

export {
  DAY_MS, REMIND_DAYS, VN_TODAY_SQL, vnToday, vnWeekStart, parseUtc, addDays, toVnDate, daysBetween, milestoneFor,
  toStoredDeadline, daysLeft, isDeadlineOpen, openDeadlineFilter, openDeadlineSql, expiredDeadlineSql,
};
