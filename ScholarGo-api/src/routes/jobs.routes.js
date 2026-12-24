import { Router } from 'express';

import { SIMULATION_JOB } from '~/constants/notificationPipeline.js';
import jobController from '~/controllers/job.controller.js';
import requireJobKey from '~/middlewares/requireJobKey.js';
import validate from '~/middlewares/validate.js';
import { jobUserSchema } from '~/validations/job.validation.js';

const router = Router();

// Chỉ admin/be gọi (trang admin), xác thực bằng khóa chung JOB_TRIGGER_KEY thay cho cookie
router.use(requireJobKey);

// Kéo học bổng thật cho cả hệ thống, không gắn với người bấm nên không cần userId
router.post('/ingestion', jobController.triggerIngestion);
router.get('/ingestion', jobController.getIngestionStatus);

// Gửi hàng đợi mail cho cả hệ thống, không gắn với người bấm
router.post(`/${SIMULATION_JOB.FLUSH_OUTBOX}`, jobController.flushOutbox);

// Mô phỏng: chạy code thật cho riêng admin đang bấm (docs/notifications/spec.md 4.8)
router.use(validate(jobUserSchema));
router.post(`/${SIMULATION_JOB.NEW_SCHOLARSHIPS}`, jobController.simulateNewScholarships);
router.post(`/${SIMULATION_JOB.DEADLINE}`, jobController.simulateDeadline);
router.post(`/${SIMULATION_JOB.DIGEST}`, jobController.simulateDigest);

export default router;
