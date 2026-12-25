import {
  REALTIME_RECONNECT_DELAYS_MS, REALTIME_RECONNECT_MAX_MS, SUPABASE_ANON_KEY, SUPABASE_URL,
} from '~/utils/constants';

let clientPromise = null;

// URL thật của Supabase: https và không phải giá trị mẫu trong .env.example ("your-project")
function isRealSupabaseUrl(url) {
  try {
    const { protocol, hostname } = new URL(url);
    return protocol === 'https:' && !hostname.startsWith('your-project');
  } catch {
    return false;
  }
}

export function isRealtimeEnabled() {
  const isDemo = import.meta.env.VITE_DEMO_MODE === 'true';
  return isRealSupabaseUrl(SUPABASE_URL) && Boolean(SUPABASE_ANON_KEY) && !isDemo;
}

// tries bắt đầu từ 1
function reconnectAfterMs(tries) {
  return REALTIME_RECONNECT_DELAYS_MS[tries - 1] ?? REALTIME_RECONNECT_MAX_MS;
}

/**
 * Một kết nối Realtime dùng chung cho cả app, tải lười để thư viện không nằm trong chunk đầu.
 * Trả null khi realtime tắt (thiếu cấu hình / còn giá trị mẫu / bản demo): khi đó không mở WebSocket nào.
 */
export function getRealtimeClient() {
  if (!isRealtimeEnabled()) return null;
  clientPromise ||= import('@supabase/realtime-js').then(function createClient({ RealtimeClient }) {
    return new RealtimeClient(`${SUPABASE_URL}/realtime/v1`, { params: { apikey: SUPABASE_ANON_KEY }, reconnectAfterMs });
  });
  return clientPromise;
}
