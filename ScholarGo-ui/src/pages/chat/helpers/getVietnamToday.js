const VIETNAM_DAY = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Ho_Chi_Minh', year: 'numeric', month: '2-digit', day: '2-digit' });

/** Hôm nay theo giờ Việt Nam, dạng 'yyyy-MM-dd'. Hạn nộp tính theo ngày giờ VN, dù người dùng đang ở múi giờ nào. */
export function getVietnamToday(now = new Date()) {
  return VIETNAM_DAY.format(now);
}
