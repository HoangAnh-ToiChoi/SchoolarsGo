import jobService from '~/services/job.service.js';
import { toActor } from '~/utils/auditActor.js';

class JobController {
  async run(req, res) {
    return res.success(await jobService.run(req.params.job, toActor(req)), 'Đã chạy xong');
  }

  async getIngestionStatus(req, res) {
    return res.success(await jobService.getIngestionStatus());
  }
}

export default new JobController();
