import { z } from 'zod';

import { SCHOLARSHIP_CHANGES_DEFAULT_LIMIT, SCHOLARSHIP_CHANGES_MAX_LIMIT } from '~/constants/internal.js';

// Mốc phải có múi giờ (Z hoặc +07:00) để không phụ thuộc múi giờ phiên kết nối. Con trỏ trang: (since, afterId) lấy từ `next` của trang trước. Chỉ since = chỉ bản ghi updated_at sau mốc
const scholarshipChangesQuerySchema = z
  .object({
    since: z.string().datetime({ offset: true, message: 'since phải là thời điểm ISO 8601 có múi giờ' }).optional(),
    afterId: z.string().uuid('afterId không hợp lệ').optional(),
    limit: z.coerce.number().int().min(1).max(SCHOLARSHIP_CHANGES_MAX_LIMIT).default(SCHOLARSHIP_CHANGES_DEFAULT_LIMIT),
  })
  .refine(query => !query.afterId || query.since, { message: 'afterId cần đi kèm since', path: ['afterId'] });

export { scholarshipChangesQuerySchema };
