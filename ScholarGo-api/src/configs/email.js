import { isProduction } from '~/configs/app.config.js';
import { escapeHtml } from '~/utils/notification/mailLayout.js';
import { BREVO_SEND_URL, MAIL_SENDER_NAME, MAIL_TIMEOUT_MS } from '~/constants/mail.js';

/**
 * Cần BREVO_API_KEY và BREVO_SENDER_EMAIL (email người gửi đã xác minh trong Brevo → Senders, Gmail cũng được,
 * không cần tên miền riêng). Thiếu một trong hai thì không gửi được: trả null, nơi gọi tự quyết định ghi log.
 */
function getMailSettings() {
  const apiKey = process.env.BREVO_API_KEY;
  const from = process.env.BREVO_SENDER_EMAIL?.trim();
  if (!apiKey || !from) return null;

  return { apiKey, sender: { name: MAIL_SENDER_NAME, email: from } };
}

function isMailConfigured() {
  return getMailSettings() !== null;
}

/** Gửi một email. Trả false khi chưa cấu hình mail (không ném lỗi); Brevo từ chối thì ném cho nơi gọi xử lý. */
async function sendMail({ to, subject, html, text, headers }) {
  const settings = getMailSettings();
  if (!settings) return false;

  // Brevo chỉ nhận một loại nội dung mỗi lần gửi: có HTML thì gửi HTML
  const content = html ? { htmlContent: html } : { textContent: text };
  const payload = { sender: settings.sender, to: [{ email: to }], subject, ...content, headers };
  const response = await fetch(BREVO_SEND_URL, {
    method: 'POST',
    headers: { 'api-key': settings.apiKey, 'content-type': 'application/json', accept: 'application/json' },
    body: JSON.stringify(payload),
    signal: AbortSignal.timeout(MAIL_TIMEOUT_MS),
  });
  if (response.ok) return true;

  const reason = await response.text();
  throw new Error(`Brevo từ chối gửi mail (${response.status}): ${reason}`);
}

async function sendResetEmail(email, resetLink) {
  const sent = await sendMail({
    to: email,
    subject: 'Đặt lại mật khẩu ScholarsGo',
    html: `
      <div style="font-family:sans-serif;max-width:480px;margin:0 auto;padding:32px;background:#0a0a1a;color:#fff;border-radius:16px;">
        <h2 style="margin:0 0 16px;font-size:24px;color:#a855f7;">ScholarsGo</h2>
        <p style="color:#ccc;line-height:1.6;">Bạn nhận được email này vì đã yêu cầu đặt lại mật khẩu.</p>
        <p style="color:#ccc;line-height:1.6;">Link có hiệu lực trong <strong style="color:#fff;">1 giờ</strong>.</p>
        <a href="${resetLink}"
           style="display:inline-block;margin:24px 0;padding:14px 28px;background:linear-gradient(135deg,#7c3aed,#0e7490);color:#fff;text-decoration:none;border-radius:12px;font-weight:700;font-size:16px;">
          Đặt lại mật khẩu
        </a>
        <p style="color:#666;font-size:12px;margin-top:24px;">Nếu bạn không yêu cầu điều này, hãy bỏ qua email này. Mật khẩu của bạn sẽ không thay đổi.</p>
      </div>
    `,
  });
  if (sent) return;

  // Link chứa token đặt lại mật khẩu: production ghi log là lộ cho ai đọc được log (Render, Sentry). Chỉ in khi dev
  if (isProduction()) console.warn('[Mailer] Mail chưa cấu hình, không gửi được email đặt lại mật khẩu');
  else console.info(`[Mailer] Mail chưa cấu hình. Reset link cho ${email}: ${resetLink}`);
}

// Khung chung cho mail tài khoản: tiêu đề, một đoạn chữ, một nút. Link do BE tự dựng (FRONTEND_URL + token hex)
function accountMailHtml(intro, link, action, footer) {
  return `<div style="font-family:'Be Vietnam Pro',Arial,sans-serif;max-width:480px;margin:auto;color:#3F3F46">
    <h2 style="color:#4F46E5;margin:0 0 12px">ScholarsGo</h2>
    <p style="line-height:1.6">${intro}</p>
    <p><a href="${link}" style="display:inline-block;background:#4F46E5;color:#fff;padding:12px 20px;border-radius:8px;text-decoration:none;font-weight:600">${action}</a></p>
    <p style="font-size:12px;line-height:1.6">${footer}</p>
  </div>`;
}

// Chưa cấu hình mail: dev in link ra terminal để vẫn bấm xác minh được; production không in (link là chìa khóa tài khoản)
async function sendAccountMail(email, subject, html, link) {
  const sent = await sendMail({ to: email, subject, html });
  if (sent) return;

  if (isProduction()) console.warn(`[Mailer] Mail chưa cấu hình, không gửi được: ${subject}`);
  else console.info(`[Mailer] Mail chưa cấu hình. ${subject} cho ${email}: ${link}`);
}

async function sendVerifyEmail(email, verifyLink) {
  const html = accountMailHtml(
    'Cảm ơn bạn đã đăng ký. Bấm nút dưới để xác minh email, xác minh xong mới đăng nhập được. Liên kết có hiệu lực 24 giờ.',
    verifyLink,
    'Xác minh email',
    'Nếu bạn không đăng ký ScholarsGo, hãy bỏ qua email này: tài khoản sẽ không dùng được khi chưa xác minh.'
  );
  await sendAccountMail(email, 'Xác minh email ScholarsGo', html, verifyLink);
}

// Ai đó đăng ký bằng email đã có tài khoản: báo cho chủ email thay vì báo "email đã tồn tại" cho người đăng ký
async function sendAccountExistsEmail(email, forgotLink) {
  const html = accountMailHtml(
    'Có người vừa đăng ký ScholarsGo bằng email này, nhưng email đã có tài khoản. Nếu là bạn và quên mật khẩu, bấm nút dưới để đặt lại.',
    forgotLink,
    'Đặt lại mật khẩu',
    'Nếu không phải bạn, hãy bỏ qua email này. Tài khoản của bạn không thay đổi gì.'
  );
  await sendAccountMail(email, 'Email của bạn đã có tài khoản ScholarsGo', html, forgotLink);
}

/** Báo admin: chủ một tài khoản đang bị vô hiệu hóa vừa đăng nhập và cần mở lại. */
async function sendDisabledLoginEmail(adminEmail, userEmail) {
  const email = escapeHtml(userEmail);
  const html = `<div style="font-family:'Be Vietnam Pro',Arial,sans-serif;max-width:480px;margin:auto;color:#3F3F46">
    <h2 style="color:#4F46E5;margin:0 0 12px">ScholarsGo</h2>
    <p style="line-height:1.6">Tài khoản <strong>${email}</strong> đang bị vô hiệu hóa và chủ tài khoản vừa đăng nhập.</p>
    <p style="line-height:1.6">Muốn mở lại: vào trang quản trị, mục Người dùng, tìm email này rồi bấm "Mở tài khoản". Sau đó trả lời cho người dùng qua email trên.</p>
  </div>`;
  const sent = await sendMail({ to: adminEmail, subject: 'Có người cần mở lại tài khoản ScholarsGo', html });
  if (!sent) console.warn('[Mailer] Mail chưa cấu hình, không báo được admin về tài khoản bị vô hiệu hóa');
}

export { sendDisabledLoginEmail, sendResetEmail, sendVerifyEmail, sendAccountExistsEmail, sendMail, isMailConfigured };
