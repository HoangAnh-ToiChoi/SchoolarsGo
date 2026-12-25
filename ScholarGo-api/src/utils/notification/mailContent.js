import { MAIL_KIND } from '~/constants/notificationMail.js';
import { MATCH_LEVEL } from '~/constants/notificationMatching.js';
import { daysBetween } from '~/utils/deadline.js';
import { escapeHtml, frame, itemHtml, itemText } from '~/utils/notification/mailLayout.js';
import { describeReason } from '~/utils/notification/reason.js';

// Nội dung ba loại mail thông báo: nhắc hạn · học bổng mới Chủ nhật (mức 1 + 2 gộp một mail) · mời quay lại.
// Mỗi loại chỉ khác tiêu đề, câu mở đầu và cách chia nhóm; danh sách học bổng và chân thư dựng chung

// Tiêu đề phải đọc lướt là hiểu mail nói gì, nên không ghi tên học bổng (thường dài, tiếng Anh, bị cắt giữa chừng)

// '2027-01-07' → '07/01'
function shortDate(day) {
  return `${day.slice(8, 10)}/${day.slice(5, 7)}`;
}

function deadlineSubject(rows, today) {
  const nearestDay = rows.map(row => row.deadline_day).sort()[0];
  const days = daysBetween(today, nearestDay);
  if (rows.length > 1) return `${rows.length} học bổng sắp hết hạn nộp, gần nhất ngày ${shortDate(nearestDay)}`;
  if (days === 0) return 'Hôm nay là hạn cuối nộp học bổng của bạn';
  return `Còn ${days} ngày để nộp học bổng của bạn (hạn ${shortDate(nearestDay)})`;
}

function deadlineMail(rows, today) {
  return {
    subject: deadlineSubject(rows, today),
    intro: 'Học bổng bạn đã lưu hoặc đang làm đơn sắp hết hạn nộp:',
    groups: [{ title: 'Nhắc hạn nộp', rows }],
  };
}

function newMatchMail(rows) {
  const groups = [
    { title: 'Khớp bộ lọc bạn theo dõi', rows: rows.filter(row => row.match_level === MATCH_LEVEL.FILTER) },
    { title: 'Hợp với hồ sơ của bạn', rows: rows.filter(row => row.match_level === MATCH_LEVEL.PROFILE) },
  ];
  return { subject: `Tuần này có ${rows.length} học bổng mới hợp với bạn`, intro: 'Tuần này có học bổng mới phù hợp với bạn:', groups };
}

function comebackMail(rows) {
  return {
    subject: `${rows.length} học bổng có thể bạn quan tâm`,
    intro: 'Mấy hôm nay bạn chưa ghé ScholarsGo. Đây là vài học bổng đang mở, chọn theo những gì bạn đã xem, lưu và tìm:',
    groups: [{ title: 'Có thể bạn quan tâm', rows }],
  };
}

const TEMPLATES = Object.freeze({
  [MAIL_KIND.DEADLINE]: deadlineMail,
  [MAIL_KIND.NEW_MATCH]: newMatchMail,
  [MAIL_KIND.COMEBACK]: comebackMail,
});

function groupHtml({ title, rows }, { frontendUrl, today }) {
  const heading = title ? `<h3 style="font-size:15px;margin:20px 0 8px;color:#3F3F46">${escapeHtml(title)} (${rows.length})</h3>` : '';
  const items = rows.map(row => itemHtml(frontendUrl, row.scholarships, describeReason(row, today))).join('');
  return `${heading}<ul style="padding-left:18px;margin:0">${items}</ul>`;
}

function groupText({ title, rows }, { frontendUrl, today }) {
  const heading = title ? `${title}\n` : '';
  const lines = rows.map(row => itemText(frontendUrl, row.scholarships, describeReason(row, today)));
  return `${heading}${lines.join('\n')}\n`;
}

/**
 * rows: dòng notifications của một người, kèm `scholarships`. unsubscribeUrl = null thì không có link hủy (nhắc hạn).
 * Trả { subject, html, text }.
 */
function buildMail(kind, { name, rows, frontendUrl, unsubscribeUrl, today }) {
  const { subject, intro, groups } = TEMPLATES[kind](rows, today);
  const shown = groups.filter(group => group.rows.length > 0);
  const context = { frontendUrl, today };

  const settingsUrl = `${frontendUrl}/profile`;
  const unsubscribeHtml = unsubscribeUrl ? ` · <a href="${escapeHtml(unsubscribeUrl)}">Hủy nhận mail gợi ý</a> (không cần đăng nhập)` : '';
  const footer = `<p style="font-size:12px;margin-top:24px"><a href="${settingsUrl}">Đổi cách nhận thông báo</a>${unsubscribeHtml}</p>`;
  const html = frame(name, `<p>${escapeHtml(intro)}</p>${shown.map(group => groupHtml(group, context)).join('')}`, footer);

  const unsubscribeText = unsubscribeUrl ? `Hủy nhận mail gợi ý: ${unsubscribeUrl}\n` : '';
  const listText = shown.map(group => groupText(group, context)).join('\n');
  const text = `Chào ${name || 'bạn'},\n\n${intro}\n\n${listText}\nĐổi cách nhận thông báo: ${settingsUrl}\n${unsubscribeText}`;
  return { subject, html, text };
}

export { buildMail };
