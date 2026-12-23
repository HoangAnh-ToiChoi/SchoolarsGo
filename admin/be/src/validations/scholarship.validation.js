import { z } from 'zod';

import { ISO_COUNTRY_CODES, COUNTRY_CODE_ALIASES } from '~/constants/country.js';
import {
  DEGREES, MAX_AGE_MAX, MAX_AGE_MIN, MAX_AMOUNT, MAX_LONG_TEXT, MAX_NATIONALITIES, NATIONALITY_PATTERN,
} from '~/constants/scholarship.js';

const NUMERIC_TEXT = /^\d+(\.\d+)?$/;

// Chỉ nhận số hoặc chuỗi số (coerce sẽ đổi false, [], "  " thành 0). Chuỗi rỗng là "không gửi", null là xóa giá trị
const emptyToUndefined = (value) => (value === '' ? undefined : value);
const toNumber = (value) => (typeof value === 'string' && NUMERIC_TEXT.test(value.trim()) ? Number(value.trim()) : value);
const parseNumber = (value) => toNumber(emptyToUndefined(value));
const amountField = z.preprocess(parseNumber, z.number().min(0).max(MAX_AMOUNT).nullable().optional());

// Tuổi tối đa (migration 008). Rỗng là "không gửi", null là xóa (về "Chưa rõ")
const maxAgeField = z.preprocess(
  parseNumber,
  z.number().int().min(MAX_AGE_MIN).max(MAX_AGE_MAX).nullable().optional()
);

// Chữ hoa, mã hay gõ nhầm đổi về mã ISO ("uk" → "GB")
function toIsoCode(code) {
  const upper = code.toUpperCase();
  return COUNTRY_CODE_ALIASES[upper] ?? upper;
}

const isIsoCode = (code) => ISO_COUNTRY_CODES.has(code);

const nationalityCode = z
  .string()
  .regex(NATIONALITY_PATTERN, 'Mã quốc gia là 2 chữ cái, ví dụ VN')
  .transform(toIsoCode)
  .refine(isIsoCode, { message: 'Mã quốc gia không có trong ISO 3166-1, ví dụ VN, GB' });

// Bỏ trùng. Danh sách rỗng lưu NULL: học bổng không ghi quốc tịch → xét điều kiện "Chưa rõ"
function toNationalityList(codes) {
  const unique = [...new Set(codes)];
  return unique.length > 0 ? unique : null;
}
const nationalitiesField = z
  .array(nationalityCode)
  .max(MAX_NATIONALITIES)
  .transform(toNationalityList)
  .nullable()
  .optional();

// Ô ngày của trình duyệt gửi YYYY-MM-DD (đã là ngày lịch); client khác gửi ISO có giờ
const deadlineField = z
  .union([z.iso.date(), z.iso.datetime()], { message: 'deadline phải là YYYY-MM-DD hoặc ISO 8601' })
  .nullable()
  .optional();

// Trường chung của tạo và sửa học bổng, KHÔNG có giá trị mặc định: zod 4 áp default cả trong .partial(),
// nên PATCH chỉ đổi tiêu đề sẽ ghi is_featured = false (gỡ nổi bật) nếu default nằm ở đây
const scholarshipFields = z.object({
  title: z.string().min(1, 'Tiêu đề không được để trống').max(500),
  provider: z.string().min(1, 'Tổ chức cấp học bổng không được để trống').max(255),
  country: z.string().max(100).optional(),
  degree: z.enum(DEGREES, { message: `degree phải là một trong: ${DEGREES.join(', ')}` }).optional(),
  field_of_study: z.string().max(255).optional(),
  amount: amountField,
  deadline: deadlineField,
  language: z.string().max(50).optional(),
  coverage: z.string().max(255).optional(),
  summary: z.string().max(MAX_LONG_TEXT).optional(),
  requirements: z.string().max(MAX_LONG_TEXT).optional(),
  min_gpa: z.coerce.number().min(0).max(4).optional(),
  min_ielts: z.coerce.number().min(0).max(9).optional(),
  eligible_nationalities: nationalitiesField,
  max_age: maxAgeField,
  is_featured: z.boolean().optional(),
  is_active: z.boolean().optional(),
});

// country, degree NOT NULL trong DB: thiếu thì báo 400 ở đây thay vì để Postgres ném lỗi 500
const createScholarshipSchema = scholarshipFields.extend({
  country: z.string().min(1, 'Quốc gia không được để trống').max(100),
  degree: z.enum(DEGREES, { message: `degree phải là một trong: ${DEGREES.join(', ')}` }),
  is_featured: z.boolean().optional().default(false),
  is_active: z.boolean().optional().default(true),
});

// Trường "không gửi" vẫn còn khóa với giá trị undefined: để nguyên thì SQL ghi NULL vào cột đó
const dropUndefined = (data) => Object.fromEntries(Object.entries(data).filter(([, value]) => value !== undefined));

// Body rỗng (hoặc chỉ có trường lạ, zod bỏ đi) thì SQL thành "SET , updated_at" → 500: chặn bằng 400
const updateScholarshipSchema = scholarshipFields
  .partial()
  .transform(dropUndefined)
  .refine((data) => Object.keys(data).length > 0, { message: 'Cần ít nhất một trường để cập nhật' });

const setFeaturedSchema = z.object({ isFeatured: z.boolean({ message: 'isFeatured là bắt buộc' }) });

export { createScholarshipSchema, updateScholarshipSchema, setFeaturedSchema };
