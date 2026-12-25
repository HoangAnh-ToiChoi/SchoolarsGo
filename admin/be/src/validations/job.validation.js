import { z } from 'zod';

import { ADMIN_JOBS } from '~/constants/job.js';

const jobParamsSchema = z.object({ job: z.enum(ADMIN_JOBS) });

export { jobParamsSchema };
