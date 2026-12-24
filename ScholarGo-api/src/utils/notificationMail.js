import { NOTIFICATION_TYPE } from '~/constants/notification.js';
import { frame, itemHtml, itemText } from '~/utils/mailLayout.js';
import { describeReason } from '~/utils/notificationReason.js';

// Mail "gửi ngay" (kênh instant): gom mọi thông báo mới của một người trong một lượt thành một thư

function subjectOf(rows) {
  const allDeadline = rows.every(row => row.type === NOTIFICATION_TYPE.DEADLINE);
  if (allDeadline && rows.length === 1) return `Sắp hết hạn: ${rows[0].scholarships.title}`;
  if (allDeadline) return `${rows.length} học bổng sắp hết hạn`;
  return 'Học bổng mới phù hợp với bạn';
}

/** rows: dòng notifications kèm `scholarships`. Trả { subject, html, text }. */
function buildInstantMail({ name, rows, frontendUrl }) {
  const items = rows.map(row => ({ scholarship: row.scholarships, note: describeReason(row) }));
  const listHtml = items.map(item => itemHtml(frontendUrl, item.scholarship, item.note)).join('');
  const listText = items.map(item => itemText(frontendUrl, item.scholarship, item.note)).join('\n');
  const footer = `<p style="font-size:12px;margin-top:24px">Đổi cách nhận thông báo ở <a href="${frontendUrl}/profile">Hồ sơ → Cài đặt thông báo</a>.</p>`;

  const html = frame(name, `<ul style="padding-left:18px;margin:0">${listHtml}</ul>`, footer);
  const text = `Chào ${name || 'bạn'},\n\n${listText}\n\nĐổi cách nhận thông báo: ${frontendUrl}/profile\n`;
  return { subject: subjectOf(rows), html, text };
}

export { buildInstantMail };
