import { createHash, timingSafeEqual } from 'node:crypto';

import { getJobTriggerKey } from '~/configs/jobTrigger.config.js';
import { JOB_KEY_HEADER } from '~/constants/job.js';
import { AppError, common } from '~/constants/errors.js';

// Băm trước khi so: timingSafeEqual cần hai bên cùng độ dài, và không để lộ độ dài khóa
function hash(value) {
  return createHash('sha256').update(value).digest();
}

// Chưa đặt khóa hoặc gửi sai khóa đều trả 404 như route không tồn tại, để không ai dò được
function requireJobKey(req, res, next) {
  const key = getJobTriggerKey();
  const given = req.get(JOB_KEY_HEADER) ?? '';
  if (!key || !timingSafeEqual(hash(given), hash(key))) throw new AppError(common.ROUTE_NOT_FOUND);

  next();
}

export default requireJobKey;
