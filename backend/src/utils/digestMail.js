import { DIGEST_GROUP_TITLES } from '~/constants/digest.js';

// Nội dung email tóm tắt hằng tuần. Tách khỏi weeklyDigest.service cho service dưới 200 dòng.
// Tên, đơn vị cấp học bổng là dữ liệu kéo từ web ngoài: luôn escape trước khi chèn vào HTML

const HTML_ESCAPES = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', '\'': '&#39;' };

function escapeHtml(value) {
  return String(value ?? '').replace(/[&<>"']/g, char => HTML_ESCAPES[char]);
}

function scholarshipUrl(frontendUrl, slug) {
  return `${frontendUrl}/scholarships/${encodeURIComponent(slug)}`;
}

function itemHtml(frontendUrl, scholarship) {
  const url = escapeHtml(scholarshipUrl(frontendUrl, scholarship.slug));
  const title = escapeHtml(scholarship.title);
  const provider = escapeHtml(scholarship.provider);
  const deadline = scholarship.deadline ? ` · Hạn ${escapeHtml(String(scholarship.deadline).slice(0, 10))}` : '';

  return `<li style="margin:0 0 10px"><a href="${url}" style="color:#4F46E5;font-weight:600;text-decoration:none">${title}</a>` +
    `<br><span style="color:#3F3F46;font-size:13px">${provider}${deadline}</span></li>`;
}

function groupHtml(frontendUrl, title, scholarships) {
  if (scholarships.length === 0) return '';

  const items = scholarships.map(scholarship => itemHtml(frontendUrl, scholarship)).join('');
  return `<h3 style="font-size:15px;margin:20px 0 8px;color:#3F3F46">${escapeHtml(title)} (${scholarships.length})</h3>` +
    `<ul style="padding-left:18px;margin:0">${items}</ul>`;
}

function groupText(frontendUrl, title, scholarships) {
  if (scholarships.length === 0) return '';

  const lines = scholarships.map(scholarship => `- ${scholarship.title}: ${scholarshipUrl(frontendUrl, scholarship.slug)}`);
  return `${title}\n${lines.join('\n')}\n`;
}

/** { filter, profile } là hai danh sách học bổng (mức 1, mức 2). Trả { html, text } của một email. */
function buildDigestMail({ name, filter, profile, frontendUrl, unsubscribeUrl }) {
  const greeting = `Chào ${escapeHtml(name || 'bạn')},`;
  const safeUnsubscribeUrl = escapeHtml(unsubscribeUrl);
  const groups = groupHtml(frontendUrl, DIGEST_GROUP_TITLES.FILTER, filter) + groupHtml(frontendUrl, DIGEST_GROUP_TITLES.PROFILE, profile);

  const html = `<div style="font-family:'Be Vietnam Pro',Arial,sans-serif;max-width:560px;margin:auto;color:#3F3F46">` +
    `<h2 style="color:#4F46E5;margin:0 0 12px">ScholarsGo</h2><p>${greeting}</p>` +
    `<p>Tuần này có học bổng mới phù hợp với bạn:</p>${groups}` +
    `<p style="color:#3F3F46;font-size:12px;margin-top:24px">Không muốn nhận email này? <a href="${safeUnsubscribeUrl}">Hủy nhận email tóm tắt</a> (không cần đăng nhập).</p></div>`;
  const text = `Chào ${name || 'bạn'},\n\n${groupText(frontendUrl, DIGEST_GROUP_TITLES.FILTER, filter)}\n` +
    `${groupText(frontendUrl, DIGEST_GROUP_TITLES.PROFILE, profile)}\nHủy nhận email tóm tắt: ${unsubscribeUrl}\n`;

  return { html, text };
}

export { buildDigestMail, escapeHtml };
