import { z } from 'zod';

const viewSchema = z.object({
  scholarship_id: z.string().uuid('scholarship_id phải là UUID hợp lệ'),
});

export { viewSchema };
