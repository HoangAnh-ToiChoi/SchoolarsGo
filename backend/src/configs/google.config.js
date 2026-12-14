// Đăng nhập bằng Google: OAuth Client ID (loại "Web application") tạo ở Google Cloud Console → APIs & Services → Credentials.
// Client ID không bí mật (FE cũng dùng, VITE_GOOGLE_CLIENT_ID); BE dùng để kiểm token Google đúng là cấp cho app này
function getGoogleClientId() {
  return (process.env.GOOGLE_CLIENT_ID || '').trim() || null;
}

export { getGoogleClientId };
