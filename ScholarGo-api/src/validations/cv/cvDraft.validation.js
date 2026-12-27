import { z } from 'zod';

import {
  CV_DEGREES, CV_MAX_CERTIFICATES, CV_CERTIFICATE_TYPE_MAX, CV_CERTIFICATE_LEVEL_MAX,
  CV_BIRTH_YEAR_MIN, CV_BIRTH_YEAR_MAX, CV_MAJOR_MAX, CV_EXPERIENCE_MAX,
  CV_MAX_FIELDS, CV_MAX_SKILLS, CV_TAG_MAX, CV_TAG_LIST_MAX,
} from '~/constants/cv.js';
import { hasValidCertificateScore } from '~/utils/eligibility/eligibility.js';

const hasScoreOrLevel = certificate => certificate.score !== undefined || certificate.level !== undefined;

// Chứng chỉ có điểm (IELTS 7.0) hoặc chỉ có mức (CEFR B1); điểm theo thang của từng loại, IELTS phải có điểm
const certificateSchema = z.object({
  type: z.string().min(1).max(CV_CERTIFICATE_TYPE_MAX),
  score: z.number().min(0).optional(),
  level: z.string().min(1).max(CV_CERTIFICATE_LEVEL_MAX).optional(),
})
  .refine(hasScoreOrLevel)
  .refine(hasValidCertificateScore);

// AI đọc sai một chứng chỉ thì chỉ bỏ chứng chỉ đó; không còn chứng chỉ đúng nào thì bỏ cả trường
function keepValidCertificates(items) {
  const results = items.map(item => certificateSchema.safeParse(item));
  const valid = results.filter(result => result.success);
  const certificates = valid.map(result => result.data);

  return certificates.length > 0 ? certificates : undefined;
}

// Lĩnh vực / kỹ năng: bỏ phần tử không phải chuỗi, rỗng hoặc quá dài, gộp trùng không phân biệt hoa thường, cắt còn `max`
function toTagList(max) {
  return function keepValidTags(items) {
    const texts = items.filter(item => typeof item === 'string');
    const trimmed = texts.map(item => item.trim());
    const valid = trimmed.filter(item => item.length > 0 && item.length <= CV_TAG_MAX);
    // Giữ cách viết gặp đầu tiên ("Computer Science" thắng " computer science ")
    const unique = valid.filter((item, index) => valid.findIndex(other => other.toLowerCase() === item.toLowerCase()) === index);

    return unique.slice(0, max);
  };
}

// Trường nào AI trả sai thì chỉ bỏ riêng trường đó (catch), không làm hỏng cả bản nháp
const cvDraftSchema = z.object({
  is_cv: z.boolean().optional().catch(undefined),
  gpa: z.number().min(0).optional().catch(undefined),
  gpa_scale: z.number().positive().optional().catch(undefined),
  certificates: z.array(z.unknown()).max(CV_MAX_CERTIFICATES).transform(keepValidCertificates).optional().catch(undefined),
  current_degree: z.enum(CV_DEGREES).optional().catch(undefined),
  birth_year: z.number().int().min(CV_BIRTH_YEAR_MIN).max(CV_BIRTH_YEAR_MAX).optional().catch(undefined),
  major: z.string().max(CV_MAJOR_MAX).optional().catch(undefined),
  experience: z.string().max(CV_EXPERIENCE_MAX).optional().catch(undefined),
  fields: z.array(z.unknown()).max(CV_TAG_LIST_MAX).transform(toTagList(CV_MAX_FIELDS)).optional().catch(undefined),
  skills: z.array(z.unknown()).max(CV_TAG_LIST_MAX).transform(toTagList(CV_MAX_SKILLS)).optional().catch(undefined),
});

export { cvDraftSchema };
