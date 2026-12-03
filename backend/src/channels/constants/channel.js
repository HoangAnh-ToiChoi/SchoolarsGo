import { ACCESS_TTL_MS } from '~/constants/auth.js';

// HỢP ĐỒNG VỚI SQL: trigger migration 010 và policy migration 022 (docs/realtimeChannels/) dựng tên kênh `user:<realtime_topic>`
// và so với claim `topic` của vé. Đổi tiền tố hoặc tên claim ở đây thì phải đổi cả hai file SQL.
// Kênh công khai `scholarships` không cần vé nên BE không biết tên nó (FE giữ ở utils/constants.js).
const USER_TOPIC_PREFIX = 'user:';

// Vé sống bằng access token: thu hồi phiên thì tối đa chừng này sau là hết nghe
const REALTIME_TOKEN_TTL_MS = ACCESS_TTL_MS;

// Supabase đòi claim `role` và `aud` của vé đều là 'authenticated'. Hai khái niệm khác nhau, tình cờ cùng giá trị
const REALTIME_ROLE = 'authenticated';
const REALTIME_AUDIENCE = 'authenticated';
const REALTIME_ALGORITHM = 'ES256';

export { USER_TOPIC_PREFIX, REALTIME_TOKEN_TTL_MS, REALTIME_ROLE, REALTIME_AUDIENCE, REALTIME_ALGORITHM };
