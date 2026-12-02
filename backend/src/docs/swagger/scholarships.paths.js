import { CRITERION, OVERALL, STATUS } from '~/constants/eligibility.js';
import {
  BEARER_AUTH,
  NULLABLE_STRING,
  PAGE_PARAM,
  UNAUTHORIZED,
  envelope,
  jsonContent,
  jsonResponse,
  limitParam,
  queryParam,
  ref,
  uuidPathParam,
} from './shared.js';

const SAVED_TAGS = ['Saved'];

const listFilters = [
  PAGE_PARAM,
  limitParam({ maximum: 50 }),
  queryParam('country', { type: 'string' }, 'Lọc theo quốc gia'),
  queryParam('degree', { type: 'string', enum: ['Bachelor', 'Master', 'PhD', 'Any'] }),
  queryParam('field', { type: 'string' }, 'Ngành học'),
  queryParam('language', { type: 'string' }),
  queryParam('min_gpa', { type: 'number' }),
  queryParam('min_ielts', { type: 'number' }),
  queryParam('deadline_from', { type: 'string', format: 'date' }),
  queryParam('deadline_to', { type: 'string', format: 'date' }),
  queryParam('amount_min', { type: 'number' }),
  queryParam('coverage', { type: 'string', enum: ['Full', 'Partial', 'Tuition', 'Stipend'] }),
  queryParam('featured', { type: 'boolean' }),
  queryParam('search', { type: 'string' }, 'Tìm theo title/provider'),
];

// Enum lấy từ constants/eligibility.js để tài liệu không lệch khi thêm tiêu chí
const eligibilityCheck = {
  type: 'object',
  properties: {
    criterion: { type: 'string', enum: Object.values(CRITERION) },
    status: { type: 'string', enum: Object.values(STATUS) },
    need: { ...NULLABLE_STRING, description: 'Yêu cầu của học bổng, null = học bổng không ghi', example: '6.5' },
    have: { ...NULLABLE_STRING, description: 'Giá trị của hồ sơ, null = hồ sơ chưa có', example: '7.0 (quy đổi từ TOEFL iBT 100)' },
  },
};

const eligibilityResult = {
  type: 'object',
  properties: {
    overall: { type: 'string', enum: Object.values(OVERALL) },
    checks: { type: 'array', items: eligibilityCheck },
  },
};

const scholarshipPaths = {
  '/api/scholarships': {
    get: {
      summary: 'Danh sách học bổng (có filter)',
      tags: ['Scholarships'],
      parameters: listFilters,
      responses: {
        200: jsonResponse(
          'Danh sách học bổng',
          envelope({ type: 'array', items: ref('Scholarship') }, ref('PaginationMeta'))
        ),
      },
    },
  },
  '/api/scholarships/{id}': {
    get: {
      summary: 'Chi tiết một học bổng',
      tags: ['Scholarships'],
      parameters: [uuidPathParam('id')],
      responses: {
        200: jsonResponse('Chi tiết học bổng', envelope(ref('ScholarshipDetail'))),
        404: { description: 'Không tìm thấy học bổng' },
      },
    },
  },
  '/api/scholarships/{id}/eligibility': {
    get: {
      summary: 'Xét hồ sơ người đang đăng nhập với điều kiện học bổng (bậc học, GPA, IELTS, quốc tịch, tuổi)',
      description:
        'overall = ineligible nếu có tiêu chí fail; unknown nếu không có fail nhưng có unknown; còn lại eligible. ' +
        'unknown: học bổng không ghi yêu cầu (need null), hồ sơ thiếu giá trị (have null) hoặc bậc học từ nguồn chưa tin.',
      tags: ['Scholarships'],
      security: BEARER_AUTH,
      parameters: [uuidPathParam('id')],
      responses: {
        200: jsonResponse('Kết quả từng tiêu chí', envelope(eligibilityResult)),
        400: { description: 'id không phải UUID' },
        401: UNAUTHORIZED,
        404: { description: 'Không tìm thấy học bổng (không có, đã tắt hoặc đã hết hạn)' },
      },
    },
  },
};

const noteBody = {
  type: 'object',
  properties: { note: { type: 'string', description: 'Ghi chú riêng' } },
};

const savedPaths = {
  '/api/saved': {
    get: {
      summary: 'Danh sách học bổng đã lưu',
      tags: SAVED_TAGS,
      security: BEARER_AUTH,
      responses: {
        200: { description: 'Danh sách saved scholarships' },
        401: UNAUTHORIZED,
      },
    },
  },
  '/api/saved/{scholarshipId}': {
    post: {
      summary: 'Lưu học bổng',
      tags: SAVED_TAGS,
      security: BEARER_AUTH,
      parameters: [uuidPathParam('scholarshipId')],
      requestBody: { content: jsonContent(noteBody) },
      responses: {
        201: { description: 'Lưu thành công' },
        401: UNAUTHORIZED,
        409: { description: 'Đã lưu học bổng này rồi' },
      },
    },
    delete: {
      summary: 'Bỏ lưu học bổng',
      tags: SAVED_TAGS,
      security: BEARER_AUTH,
      parameters: [uuidPathParam('scholarshipId')],
      responses: {
        200: { description: 'Bỏ lưu thành công' },
        401: UNAUTHORIZED,
        404: { description: 'Chưa lưu học bổng này' },
      },
    },
  },
};

export { scholarshipPaths, savedPaths };
