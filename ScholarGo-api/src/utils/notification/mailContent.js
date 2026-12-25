import { MAIL_KIND, MAIL_SUBJECT } from '~/constants/notificationMail.js';
import { MATCH_LEVEL } from '~/constants/notificationMatching.js';
import { escapeHtml, frame, itemHtml, itemText } from '~/utils/notification/mailLayout.js';
import { describeReason } from '~/utils/notification/reason.js';

// Nội dung ba loại mail thông báo: nhắc hạn · học bổng mới Chủ nhật (mức 1 + 2 gộp một mail) · mời quay lại.
// Mỗi loại chỉ khác tiêu đề (MAIL_SUBJECT), câu mở đầu và cách chia nhóm; danh sách học bổng và chân thư dựng chung

function deadlineMail(rows) {
  return {
    intro: 'Học bổng bạn đã lưu hoặc đang làm đơn sắp hết hạn nộp:',
    groups: [{ title: 'Nhắc hạn nộp', rows }],
  };
}

function newMatchMail(rows) {
  const groups = [
    { title: 'Khớp bộ lọc bạn theo dõi', rows: rows.filter(row => row.match_level === MATCH_LEVEL.FILTER) },
    { title: 'Hợp với hồ sơ của bạn', rows: rows.filter(row => row.match_level === MATCH_LEVEL.PROFILE) },
  ];
  return { intro: 'Tuần này có học bổng mới phù hợp với bạn:', groups };
}

function comebackMail(rows) {
  return {
    intro: 'Mấy hôm nay bạn chưa ghé ScholarsGo. Đây là vài học bổng đang mở, chọn theo những gì bạn đã xem, lưu và tìm:',
    groups: [{ title: 'Có thể bạn quan tâm', rows }],
  };
}

const TEMPLATES = Object.freeze({
  [MAIL_KIND.DEADLINE]: deadlineMail,
  [MAIL_KIND.NEW_MATCH]: newMatchMail,
  [MAIL_KIND.COMEBACK]: comebackMail,
});

// Mail thử bốc ngẫu nhiên: nói rõ để người đọc không tưởng đây là gợi ý thật
function sampleMail(rows) {
  return {
    intro: 'Đây là mail thử từ trang quản trị. Lượt này không có học bổng nào phù hợp nên hệ thống bốc ngẫu nhiên:',
    groups: [{ title: 'Học bổng đang mở', rows }],
  };
}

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
function buildMail(kind, { name, rows, frontendUrl, unsubscribeUrl, today, isSample = false }) {
  const { intro, groups } = isSample ? sampleMail(rows) : TEMPLATES[kind](rows);
  const shown = groups.filter(group => group.rows.length > 0);
  const context = { frontendUrl, today };

  const settingsUrl = `${frontendUrl}/profile`;
  const unsubscribeHtml = unsubscribeUrl ? ` · <a href="${escapeHtml(unsubscribeUrl)}">Hủy nhận mail gợi ý</a> (không cần đăng nhập)` : '';
  const footer = `<p style="font-size:12px;margin-top:24px"><a href="${settingsUrl}">Đổi cách nhận thông báo</a>${unsubscribeHtml}</p>`;
  const html = frame(name, `<p>${escapeHtml(intro)}</p>${shown.map(group => groupHtml(group, context)).join('')}`, footer);

  const unsubscribeText = unsubscribeUrl ? `Hủy nhận mail gợi ý: ${unsubscribeUrl}\n` : '';
  const listText = shown.map(group => groupText(group, context)).join('\n');
  const text = `Chào ${name || 'bạn'},\n\n${intro}\n\n${listText}\nĐổi cách nhận thông báo: ${settingsUrl}\n${unsubscribeText}`;
  return { subject: MAIL_SUBJECT[kind], html, text };
}

export { buildMail };
