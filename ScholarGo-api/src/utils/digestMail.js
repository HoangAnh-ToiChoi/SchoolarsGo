import { DIGEST_GROUP_TITLES } from '~/constants/digest.js';
import { escapeHtml, frame, itemHtml, itemText } from '~/utils/mailLayout.js';
import { describeReason } from '~/utils/notificationReason.js';

// Nội dung email tóm tắt hằng tuần. Tách khỏi weeklyDigest.service cho service dưới 200 dòng.
// Mỗi nhóm là danh sách dòng notifications kèm `scholarships`; mỗi học bổng có một dòng lý do

function groupHtml(frontendUrl, title, rows) {
  if (rows.length === 0) return '';

  const items = rows.map(row => itemHtml(frontendUrl, row.scholarships, describeReason(row))).join('');
  return `<h3 style="font-size:15px;margin:20px 0 8px;color:#3F3F46">${escapeHtml(title)} (${rows.length})</h3>` +
    `<ul style="padding-left:18px;margin:0">${items}</ul>`;
}

function groupText(frontendUrl, title, rows) {
  if (rows.length === 0) return '';

  const lines = rows.map(row => itemText(frontendUrl, row.scholarships, describeReason(row)));
  return `${title}\n${lines.join('\n')}\n\n`;
}

/** { filter, profile, interest } là ba danh sách theo mức. Trả { html, text } của một email. */
function buildDigestMail({ name, filter, profile, interest, frontendUrl, unsubscribeUrl }) {
  const sections = [[DIGEST_GROUP_TITLES.FILTER, filter], [DIGEST_GROUP_TITLES.PROFILE, profile], [DIGEST_GROUP_TITLES.INTEREST, interest]];
  const groupsHtml = sections.map(([title, rows]) => groupHtml(frontendUrl, title, rows)).join('');
  const groupsText = sections.map(([title, rows]) => groupText(frontendUrl, title, rows)).join('');
  const safeUnsubscribeUrl = escapeHtml(unsubscribeUrl);
  const footer = `<p style="font-size:12px;margin-top:24px">Không muốn nhận email này? <a href="${safeUnsubscribeUrl}">Hủy nhận email tóm tắt</a> (không cần đăng nhập).</p>`;

  const html = frame(name, `<p>Tuần này có học bổng mới phù hợp với bạn:</p>${groupsHtml}`, footer);
  const text = `Chào ${name || 'bạn'},\n\n${groupsText}Hủy nhận email tóm tắt: ${unsubscribeUrl}\n`;
  return { html, text };
}

export { buildDigestMail };
