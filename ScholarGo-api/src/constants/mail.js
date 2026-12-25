// Gửi qua API HTTPS (cổng 443) của Brevo: Render gói free chặn cổng SMTP nên Gmail + Nodemailer không gửi được
const BREVO_SEND_URL = 'https://api.brevo.com/v3/smtp/email';
const MAIL_TIMEOUT_MS = 10_000;
const MAIL_SENDER_NAME = 'ScholarsGo';

export { BREVO_SEND_URL, MAIL_TIMEOUT_MS, MAIL_SENDER_NAME };
