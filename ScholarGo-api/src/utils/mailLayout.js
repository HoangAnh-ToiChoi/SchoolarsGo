// Khung HTML dùng chung cho mail thông báo (mail ngay: notificationMail.js · mail tóm tắt: digestMail.js).
// Tên học bổng, đơn vị cấp là dữ liệu kéo từ web ngoài: luôn escape trước khi chèn vào HTML

const HTML_ESCAPES = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', '\'': '&#39;' };

function escapeHtml(value) {
  return String(value ?? '').replace(/[&<>"']/g, char => HTML_ESCAPES[char]);
}

function scholarshipUrl(frontendUrl, slug) {
  return `${frontendUrl}/scholarships/${encodeURIComponent(slug)}`;
}

/** Một học bổng: tên (link), đơn vị cấp + hạn, dòng lý do nhỏ (nếu có). */
function itemHtml(frontendUrl, scholarship, note = null) {
  const url = escapeHtml(scholarshipUrl(frontendUrl, scholarship.slug));
  const deadline = scholarship.deadline ? ` · Hạn ${escapeHtml(String(scholarship.deadline).slice(0, 10))}` : '';
  const noteHtml = note ? `<br><span style="color:#71717A;font-size:12px">${escapeHtml(note)}</span>` : '';

  return `<li style="margin:0 0 10px"><a href="${url}" style="color:#4F46E5;font-weight:600;text-decoration:none">` +
    `${escapeHtml(scholarship.title)}</a><br><span style="color:#3F3F46;font-size:13px">${escapeHtml(scholarship.provider)}` +
    `${deadline}</span>${noteHtml}</li>`;
}

function itemText(frontendUrl, scholarship, note = null) {
  const suffix = note ? ` (${note})` : '';
  return `- ${scholarship.title}: ${scholarshipUrl(frontendUrl, scholarship.slug)}${suffix}`;
}

/** Khung thư: logo, lời chào, nội dung, chân thư (đã là HTML an toàn). */
function frame(name, body, footer = '') {
  return `<div style="font-family:'Be Vietnam Pro',Arial,sans-serif;max-width:560px;margin:auto;color:#3F3F46">` +
    `<h2 style="color:#4F46E5;margin:0 0 12px">ScholarsGo</h2><p>Chào ${escapeHtml(name || 'bạn')},</p>${body}${footer}</div>`;
}

export { escapeHtml, scholarshipUrl, itemHtml, itemText, frame };
