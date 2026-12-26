import { z } from 'zod';

const DEGREES = ['Bachelor', 'Master', 'PhD', 'Any'];

const LANGUAGES = [
  'English',
  'Vietnamese',
  'Korean',
  'Japanese',
  'Chinese',
  'German',
  'French',
  'Spanish',
  'Other',
];

const COVERAGES = ['Full', 'Partial', 'Tuition', 'Stipend', 'Accommodation'];

const scholarshipQuerySchema = z.object({
  page: z.coerce.number().int().positive().optional().default(1),
  limit: z.coerce.number().int().min(1).max(50).optional().default(20),
  country: z.string().max(100).optional(),
  scope: z.enum(['domestic', 'international']).optional(),
  degree: z
    .string()
    .refine(v => !v || DEGREES.includes(v), {
      message: `degree phải là một trong: ${DEGREES.join(', ')}`,
    })
    .optional(),
  field: z.string().max(255).optional(),
  language: z
    .string()
    .refine(v => !v || LANGUAGES.includes(v), { message: `language không hợp lệ` })
    .optional(),
  min_gpa: z.coerce.number().min(0).max(4).optional(),
  min_ielts: z.coerce.number().min(0).max(9).optional(),
  deadline_from: z.string().datetime().optional(),
  deadline_to: z.string().datetime().optional(),
  amount_min: z.coerce.number().min(0).optional(),
  coverage: z
    .string()
    .refine(v => !v || COVERAGES.includes(v), {
      message: `coverage phải là một trong: ${COVERAGES.join(', ')}`,
    })
    .optional(),
  featured: z.enum(['true', 'false']).optional(),
  search: z.string().max(255).optional(),
  // Trang Khám phá của người đã đăng nhập: học bổng hợp nhất đứng đầu, hết mới tới danh sách thường
  personalized: z.enum(['true', 'false']).optional(),
});

// GET /scholarships/:id/eligibility chỉ nhận UUID (trang chi tiết đã có id sau khi tải theo slug)
const scholarshipIdParamsSchema = z.object({
  id: z.string().uuid('id học bổng phải là UUID hợp lệ'),
});

export { scholarshipQuerySchema, scholarshipIdParamsSchema, DEGREES };