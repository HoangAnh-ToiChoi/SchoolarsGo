import { z } from 'zod';

import { ALERT_FILTER_KEYS, ALERT_LIMIT_OPTIONS, ALERT_TEXT_MAX } from '~/constants/alert.js';
import { compactFilters } from '~/utils/alert/alertFilter.js';
import { scholarshipQuerySchema } from '~/validations/scholarship/scholarship.validation.js';

// Cùng luật từng trường với bộ lọc trang chủ; tiêu chí ngoài danh sách (scope, page…) bị bỏ
const pickedKeys = Object.fromEntries(ALERT_FILTER_KEYS.map(key => [key, true]));
const homeFiltersSchema = scholarshipQuerySchema.pick(pickedKeys);

// jsonb không nhận ký tự NUL và Unicode hỏng; chuỗi toàn %, _ khớp mọi học bổng
const CONTROL_OR_BROKEN = /[\p{Cc}\p{Cs}]/u;
const HAS_LETTER_OR_DIGIT = /[\p{L}\p{N}]/u;

function isValidText(value) {
  const text = value.trim();
  if (text === '') return true;
  return text.length <= ALERT_TEXT_MAX && !CONTROL_OR_BROKEN.test(text) && HAS_LETTER_OR_DIGIT.test(text);
}

// Chỉ nhận chữ hoặc số: z.coerce phía sau đổi cả true, [3] thành số
function isValidValue(value) {
  return typeof value === 'number' || (typeof value === 'string' && isValidText(value));
}

const rawFiltersSchema = z.record(z.string(), z.unknown()).superRefine((filters, ctx) => {
  for (const key of ALERT_FILTER_KEYS) {
    const value = filters[key];
    if (value === undefined || isValidValue(value)) continue;
    ctx.addIssue({ code: 'custom', path: [key], message: `${key} không hợp lệ (chữ tối đa ${ALERT_TEXT_MAX} ký tự, có ít nhất một chữ hoặc số)` });
  }
});

const filtersSchema = rawFiltersSchema
  .pipe(homeFiltersSchema)
  .transform(compactFilters)
  .refine(filters => Object.keys(filters).length > 0, { message: 'Chọn ít nhất một tiêu chí để theo dõi' });

const alertCreateSchema = z.object({ filters: filtersSchema });

const alertUpdateSchema = z.object({ enabled: z.boolean({ message: 'enabled phải là true hoặc false' }) });

const alertIdSchema = z.object({ id: z.string().uuid('id theo dõi không hợp lệ') });

// Số thật (không coerce), chỉ các nấc cho phép
const alertLimitSchema = z.object({
  limit: z.number().int().refine(value => ALERT_LIMIT_OPTIONS.includes(value), { message: `limit phải là một trong: ${ALERT_LIMIT_OPTIONS.join(', ')}` }),
}).strict();

export { alertCreateSchema, alertUpdateSchema, alertIdSchema, alertLimitSchema };
