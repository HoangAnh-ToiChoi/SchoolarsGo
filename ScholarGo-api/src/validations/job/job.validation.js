import { z } from 'zod';

import { CRON_TASK } from '~/constants/job.js';

// Mô phỏng chạy cho đúng một người: admin đang bấm (admin/be lấy từ phiên đăng nhập, không lấy từ trình duyệt)
const jobUserSchema = z.object({ userId: z.string().uuid() }).strict();

const cronTaskSchema = z.object({ task: z.enum(Object.values(CRON_TASK)) });

export { jobUserSchema, cronTaskSchema };
