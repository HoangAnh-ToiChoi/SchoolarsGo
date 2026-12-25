import { Router } from 'express';

import { SIMULATION_JOB } from '~/constants/notificationSimulation.js';
import jobController from '~/controllers/job/job.controller.js';
import requireJobKey from '~/middlewares/requireJobKey.js';
import validate from '~/middlewares/validate.js';
import { cronTaskSchema, jobUserSchema } from '~/validations/job/job.validation.js';

const router = Router();

// Chỉ admin/be (trang admin), Supabase và GitHub Actions gọi, xác thực bằng khóa chung JOB_TRIGGER_KEY thay cho cookie
router.use(requireJobKey);

// Việc định kỳ: Supabase gọi theo lịch (migration 035), chạy tay bằng .github/workflows/cron.yml
router.post('/cron/:task', validate(cronTaskSchema, 'params'), jobController.runCron);

// Kéo học bổng thật cho cả hệ thống, không gắn với người bấm nên không cần userId
router.post('/ingestion', jobController.triggerIngestion);
router.get('/ingestion', jobController.getIngestionStatus);

// Gửi hàng đợi mail cho cả hệ thống, không gắn với người bấm
router.post(`/${SIMULATION_JOB.FLUSH_OUTBOX}`, jobController.flushOutbox);

// Mô phỏng: chạy code thật cho riêng admin đang bấm (docs/notifications/spec.md)
router.use(validate(jobUserSchema));
router.post(`/${SIMULATION_JOB.SUNDAY}`, jobController.simulateSunday);
router.post(`/${SIMULATION_JOB.DEADLINE}`, jobController.simulateDeadline);
router.post(`/${SIMULATION_JOB.COMEBACK}`, jobController.simulateComeback);

export default router;
