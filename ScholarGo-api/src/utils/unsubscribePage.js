import { escapeHtml } from '~/utils/digestMail.js';

// Trang HTML nhỏ cho link "Hủy nhận email tóm tắt" (mở từ hộp thư, người nhận có thể chưa đăng nhập, không qua FE).
// GET chỉ hiện nút xác nhận (trình quét link của hộp thư mở GET không làm tắt nhầm); bấm nút mới gửi POST.

function layout(body) {
  return `<!doctype html><html lang="vi"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>ScholarsGo · Email tóm tắt</title></head>
<body style="font-family:'Be Vietnam Pro',Arial,sans-serif;color:#3F3F46;max-width:480px;margin:48px auto;padding:0 16px">
<h1 style="color:#4F46E5;font-size:24px">ScholarsGo</h1>${body}</body></html>`;
}

function confirmPage(token) {
  const safeToken = escapeHtml(token);
  return layout(`<p>Bạn muốn ngừng nhận email "Học bổng mới tuần này"?</p>
<form method="post" action="?token=${safeToken}">
<button type="submit" style="height:40px;padding:0 20px;border:0;border-radius:8px;background:#4F46E5;color:#fff;font-weight:600;cursor:pointer">Hủy nhận email</button>
</form>`);
}

function resultPage(done) {
  const message = done
    ? 'Đã hủy. Bạn sẽ không nhận email tóm tắt hằng tuần nữa. Muốn nhận lại thì bật ở trang hồ sơ.'
    : 'Link hủy không hợp lệ. Bạn có thể tắt email tóm tắt ở trang hồ sơ sau khi đăng nhập.';
  return layout(`<p>${message}</p>`);
}

export { confirmPage, resultPage };
