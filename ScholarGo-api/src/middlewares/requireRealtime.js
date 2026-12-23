import { getRealtimeSigningKey } from '~/configs/supabase.js';
import { AppError, channel } from '~/constants/errors.js';

// Chưa cấu hình khóa ký vé Realtime thì trả 404 ngay, TRƯỚC auth: khỏi tra phiên trong DB cho một route chắc chắn không phục vụ.
// FE nhận 404 thì thôi hỏi vé, chuông tự làm mới theo chu kỳ
function requireRealtime(req, res, next) {
  if (!getRealtimeSigningKey()) throw new AppError(channel.NOT_FOUND);
  next();
}

export { requireRealtime };
