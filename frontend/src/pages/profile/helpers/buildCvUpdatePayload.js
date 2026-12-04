import {
  CV_CERTIFICATE_LEVEL_MAX,
  CV_CERTIFICATE_TYPE_MAX,
  CV_CURRENT_DEGREES,
  CV_EXPERIENCE_MAX,
  CV_MAJOR_MAX,
  CV_MAX_CERTIFICATES,
} from '~/pages/profile/constants';
import { validateBirthYear } from '~/pages/profile/helpers/validateBirthYear';
import { validateGPA } from '~/pages/profile/helpers/validateGPA';

const SCORE_MAX_BY_NAME = {
  ielts: 9,
  ieltsacademic: 9,
  toefl: 120,
  toeflibt: 120,
  toeic: 990,
  toeiclr: 990,
  toeiclisteningreading: 990,
  toeiclisteningandreading: 990,
};

function normalizeCertName(type) {
  return String(type || '').toLowerCase().replace(/[^a-z]/g, '');
}

function validateCertificates(items) {
  if (!Array.isArray(items) || items.length === 0) return { error: 'Vui lòng nhập ít nhất 1 chứng chỉ hoặc bỏ chọn dòng này.' };
  if (items.length > CV_MAX_CERTIFICATES) return { error: `Tối đa ${CV_MAX_CERTIFICATES} chứng chỉ.` };

  const cleaned = [];
  for (const item of items) {
    const type = String(item?.type ?? '').trim();
    const level = String(item?.level ?? '').trim();
    const rawScore = String(item?.score ?? '').trim();

    if (!type || type.length > CV_CERTIFICATE_TYPE_MAX) {
      return { error: `Tên chứng chỉ phải từ 1–${CV_CERTIFICATE_TYPE_MAX} ký tự.` };
    }
    if (!rawScore && !level) {
      return { error: `Chứng chỉ ${type} cần có điểm hoặc mức.` };
    }
    if (level.length > CV_CERTIFICATE_LEVEL_MAX) {
      return { error: `Mức chứng chỉ tối đa ${CV_CERTIFICATE_LEVEL_MAX} ký tự.` };
    }

    const entry = { type };
    if (rawScore !== '') {
      const score = Number(rawScore);
      const max = SCORE_MAX_BY_NAME[normalizeCertName(type)] ?? 120;
      if (!Number.isFinite(score) || score < 0 || score > max) {
        return { error: `Điểm ${type} phải trong khoảng 0–${max}.` };
      }
      entry.score = score;
    } else if (normalizeCertName(type).startsWith('ielts')) {
      return { error: 'IELTS bắt buộc nhập điểm số (0–9).' };
    }
    if (level !== '') entry.level = level;
    cleaned.push(entry);
  }

  return { value: cleaned };
}

function validateRow(row, currentYear) {
  const { key, value } = row;
  if (key === 'gpa') {
    if (String(value).trim() === '') return { error: 'Vui lòng nhập GPA hoặc bỏ chọn dòng này.' };
    const err = validateGPA(value);
    return err ? { error: err } : { value: Number(value) };
  }
  if (key === 'birth_year') {
    if (String(value).trim() === '') return { error: 'Vui lòng nhập năm sinh hoặc bỏ chọn dòng này.' };
    const err = validateBirthYear(value, currentYear);
    return err ? { error: err } : { value: Number(value) };
  }
  if (key === 'current_degree') {
    return CV_CURRENT_DEGREES.includes(value) ? { value } : { error: 'Vui lòng chọn bậc học hợp lệ.' };
  }
  if (key === 'major') {
    const trimmed = String(value ?? '').trim();
    if (!trimmed) return { error: 'Vui lòng nhập ngành học hoặc bỏ chọn dòng này.' };
    return trimmed.length > CV_MAJOR_MAX ? { error: `Ngành học tối đa ${CV_MAJOR_MAX} ký tự.` } : { value: trimmed };
  }
  if (key === 'experience') {
    const trimmed = String(value ?? '').trim();
    if (!trimmed) return { error: 'Vui lòng nhập kinh nghiệm hoặc bỏ chọn dòng này.' };
    return trimmed.length > CV_EXPERIENCE_MAX ? { error: `Kinh nghiệm tối đa ${CV_EXPERIENCE_MAX} ký tự.` } : { value: trimmed };
  }
  if (key === 'certificates') return validateCertificates(value);
  return { value };
}

/** Chỉ kiểm tra và gom các dòng được tick để gửi qua PUT /profile. */
export function buildCvUpdatePayload(rows, currentYear = new Date().getFullYear()) {
  const selected = rows.filter((row) => row.checked);
  if (selected.length === 0) {
    return { errors: { _form: 'Vui lòng tick ít nhất một trường muốn cập nhật.' }, payload: null };
  }

  const errors = {};
  const payload = {};

  for (const row of selected) {
    const result = validateRow(row, currentYear);
    if (result.error) errors[row.key] = result.error;
    else payload[row.key] = result.value;
  }

  if (Object.keys(errors).length > 0) return { errors, payload: null };
  return { errors: {}, payload };
}
