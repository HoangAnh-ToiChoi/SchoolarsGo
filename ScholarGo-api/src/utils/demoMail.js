import { escapeHtml } from '~/utils/digestMail.js';

// Email của bản demo "Chạy ngay" (nhắc hạn, học bổng mới). Tên học bổng kéo từ web ngoài: luôn escape

function scholarshipUrl(frontendUrl, slug) {
  return `${frontendUrl}/scholarships/${encodeURIComponent(slug)}`;
}

function frame(name, body) {
  return `<div style="font-family:'Be Vietnam Pro',Arial,sans-serif;max-width:560px;margin:auto;color:#3F3F46">` +
    `<h2 style="color:#4F46E5;margin:0 0 12px">ScholarsGo</h2><p>Chào ${escapeHtml(name || 'bạn')},</p>${body}</div>`;
}

function itemHtml(frontendUrl, scholarship, note) {
  const url = escapeHtml(scholarshipUrl(frontendUrl, scholarship.slug));
  const extra = note ? `<br><span style="color:#71717A;font-size:12px">${escapeHtml(note)}</span>` : '';
  return `<li style="margin:0 0 10px"><a href="${url}" style="color:#4F46E5;font-weight:600;text-decoration:none">` +
    `${escapeHtml(scholarship.title)}</a><br><span style="font-size:13px">${escapeHtml(scholarship.provider)}</span>${extra}</li>`;
}

/** Nhắc một học bổng đã lưu sắp hết hạn. */
function buildDeadlineMail({ name, scholarship, daysLeft, frontendUrl }) {
  const when = daysLeft <= 0 ? 'hết hạn hôm nay' : `còn ${daysLeft} ngày là hết hạn`;
  const deadline = String(scholarship.deadline).slice(0, 10);
  const body = `<p>Học bổng bạn đã lưu <strong>${when}</strong> (hạn ${escapeHtml(deadline)}):</p>` +
    `<ul style="padding-left:18px">${itemHtml(frontendUrl, scholarship)}</ul>`;
  const text = `Chào ${name || 'bạn'},\n\n"${scholarship.title}" ${when} (hạn ${deadline}).\n${scholarshipUrl(frontendUrl, scholarship.slug)}\n`;

  return { subject: `Sắp hết hạn: ${scholarship.title}`, html: frame(name, body), text };
}

/** Học bổng mới: mức 1 (khớp theo dõi), mức 2 (hợp hồ sơ, kèm lý do). */
function buildNewMatchMail({ name, filter, profile, frontendUrl }) {
  const filterHtml = filter.map(item => itemHtml(frontendUrl, item.scholarship, 'Khớp bộ lọc bạn theo dõi')).join('');
  const profileHtml = profile.map(item => itemHtml(frontendUrl, item.scholarship, item.reasons.join(' · '))).join('');
  const body = `<p>Có học bổng mới phù hợp với bạn:</p><ul style="padding-left:18px">${filterHtml}${profileHtml}</ul>`;
  const lines = [...filter, ...profile].map(item => `- ${item.scholarship.title}: ${scholarshipUrl(frontendUrl, item.scholarship.slug)}`);

  return { subject: 'Học bổng mới phù hợp với bạn', html: frame(name, body), text: `Chào ${name || 'bạn'},\n\n${lines.join('\n')}\n` };
}

export { buildDeadlineMail, buildNewMatchMail };
