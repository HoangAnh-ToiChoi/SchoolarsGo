import { z } from 'zod';

import { FOR_YOU_DEFAULT_LIMIT, FOR_YOU_MAX_LIMIT } from '~/constants/forYou.js';
import { scholarshipQuerySchema } from '~/validations/scholarship/scholarship.validation.js';

// Cùng bộ lọc với danh sách trang Khám phá (đang lọc gì thì ưu tiên trong kết quả lọc đó), không phân trang
const forYouQuerySchema = scholarshipQuerySchema.omit({ page: true, limit: true, personalized: true }).extend({
  limit: z.coerce.number().int().min(1).max(FOR_YOU_MAX_LIMIT).optional().default(FOR_YOU_DEFAULT_LIMIT),
});

export { forYouQuerySchema };
