import { createClient } from '@supabase/supabase-js';

let client;

function getSupabase() {
  if (client) return client;

  const { SUPABASE_URL: url, SUPABASE_SERVICE_ROLE_KEY: key } = process.env;
  if (!url || !key) throw new Error('Thiếu SUPABASE_URL hoặc SUPABASE_SERVICE_ROLE_KEY');

  client = createClient(url, key, { auth: { persistSession: false } });

  return client;
}

function hasSupabaseConfig() {
  return Boolean(process.env.SUPABASE_URL && process.env.SUPABASE_SERVICE_ROLE_KEY);
}

/**
 * Khóa riêng ES256 để ký vé Realtime (khóa công khai đã nhập vào Supabase → JWT Keys). Đọc lúc ký, không đọc lúc khởi động,
 * để server vẫn chạy khi chưa cấu hình. Thiếu thì trả null. PEM trong .env viết xuống dòng bằng `\n`.
 */
function getRealtimeSigningKey() {
  const { REALTIME_SIGNING_PRIVATE_KEY: pem, REALTIME_SIGNING_KEY_ID: keyId } = process.env;
  if (!pem || !keyId) return null;

  const privateKey = pem.replace(/\\n/g, '\n');
  return { privateKey, keyId };
}

export { hasSupabaseConfig, getRealtimeSigningKey };
export default getSupabase;