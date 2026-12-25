import { createHash, timingSafeEqual } from 'node:crypto';

import { getInternalKey } from '~/configs/chatbot.config.js';
import { AppError, internal as internalErrors } from '~/constants/errors.js';

// So bằng băm cùng độ dài + timingSafeEqual: thời gian so không lộ khóa đúng tới ký tự thứ mấy
function digest(value) {
  return createHash('sha256').update(value).digest();
}

/** Route nội bộ cho laptop chatbot: header x-internal-key phải khớp INTERNAL_KEY. Chưa đặt khóa thì luôn 401. */
function requireInternalKey(req, res, next) {
  const expected = getInternalKey();
  const provided = req.get('x-internal-key') || '';
  const matched = timingSafeEqual(digest(provided), digest(expected));
  if (!expected || !matched) throw new AppError(internalErrors.KEY_INVALID);

  next();
}

export default requireInternalKey;
