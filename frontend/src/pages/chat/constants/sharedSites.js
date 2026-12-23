// Trang ai cũng đăng được hoặc rút gọn link: cùng tên miền không có nghĩa là cùng một nơi. Tính cả tên miền con
export const SHARED_SITES = Object.freeze([
  // Google Sites, Docs, Drive, Forms và trang chuyển hướng google.com/url
  'google.com', 'forms.gle', 'goo.gl',
  // Rút gọn link
  'bit.ly', 'tinyurl.com', 't.co', 'ow.ly', 'is.gd', 'cutt.ly', 'rebrand.ly', 'shorturl.at', 'lnkd.in', 'linktr.ee',
  // Mạng xã hội, nhắn tin
  'facebook.com', 'fb.com', 'instagram.com', 'linkedin.com', 'youtube.com', 'youtu.be', 'twitter.com', 'x.com', 'tiktok.com',
  't.me', 'telegram.me', 'wa.me', 'zalo.me', 'reddit.com',
  // Kho tài liệu, biểu mẫu, blog theo đường dẫn
  'medium.com', 'notion.site', 'notion.so', 'dropbox.com', 'sharepoint.com', '1drv.ms', 'typeform.com', 'jotform.com', 'airtable.com',
  'scribd.com', 'issuu.com', 'github.com', 'amazonaws.com', 'googleapis.com',
]);
