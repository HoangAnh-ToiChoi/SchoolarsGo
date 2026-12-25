// Đăng nhập admin bằng Google: dùng CÙNG OAuth Client ID với ScholarGo-api (một tài khoản Google = một người dùng).
// Client ID không bí mật (FE cũng dùng, VITE_GOOGLE_CLIENT_ID); BE dùng để kiểm token Google đúng là cấp cho app này
function getGoogleClientId() {
  return (process.env.GOOGLE_CLIENT_ID || '').trim() || null;
}

export { getGoogleClientId };
