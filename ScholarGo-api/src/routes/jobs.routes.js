import { Router } from 'express';

import jobController from '~/controllers/job.controller.js';
import requireJobKey from '~/middlewares/requireJobKey.js';
import validate from '~/middlewares/validate.js';
import { jobUserSchema } from '~/validations/job.validation.js';

const router = Router();

// Chỉ admin/be gọi (nút "Chạy ngay" ở trang admin), xác thực bằng khóa chung JOB_TRIGGER_KEY thay cho cookie
router.use(requireJobKey);

// Kéo học bổng thật cho cả hệ thống, không gắn với người bấm nên không cần userId
router.post('/ingestion', jobController.triggerIngestion);
router.get('/ingestion', jobController.getIngestionStatus);

// Bản demo: mỗi lần bấm tạo thông báo + email cho riêng admin đang bấm (lịch tự chạy thật vẫn ở jobs/)
router.use(validate(jobUserSchema));
router.post('/deadlineReminders', jobController.runDeadlineReminders);
router.post('/scholarshipAlerts', jobController.runScholarshipAlerts);
router.post('/digestPreview', jobController.sendDigestPreview);

export default router;
