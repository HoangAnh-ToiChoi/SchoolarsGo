import { CV_DEGREE_LABELS, CV_FIELDS_META } from '~/pages/profile/constants';

function formatCertificateList(items) {
  if (!Array.isArray(items) || items.length === 0) return '';
  return items
    .map((item) => {
      const metric = item.score !== undefined && item.score !== null ? item.score : item.level;
      return metric !== undefined && metric !== null ? `${item.type} ${metric}` : item.type;
    })
    .filter(Boolean)
    .join(', ');
}

function formatCurrentDisplay(key, value) {
  if (value === undefined || value === null || value === '') return 'Chưa có';
  if (key === 'certificates') return formatCertificateList(value) || 'Chưa có';
  if (key === 'current_degree') return CV_DEGREE_LABELS[value] || value;
  return String(value);
}

let nextCertId = 1;

/** Tạo mã khóa cục bộ ổn định cho mỗi dòng chứng chỉ trong form xác nhận CV. */
export function createCertificateRowId() {
  return `cert-${nextCertId++}`;
}

function normalizeDraftValue(key, value) {
  if (key === 'certificates') {
    return Array.isArray(value)
      ? value.map((c) => ({
          _id: createCertificateRowId(),
          type: c?.type ?? '',
          score: c?.score !== undefined && c?.score !== null ? String(c.score) : '',
          level: c?.level ?? '',
        }))
      : [];
  }
  if (value === undefined || value === null) return '';
  return String(value);
}

function hasValue(key, value) {
  if (key === 'certificates') return Array.isArray(value) && value.length > 0;
  return value !== undefined && value !== null && String(value).trim() !== '';
}

/** Ghép dữ liệu hồ sơ hiện tại (GET /profile) với bản nháp AI đọc từ CV thành danh sách dòng đối chiếu. */
export function buildCvDiffRows(profile = {}, draft = {}) {
  return CV_FIELDS_META.map((meta) => {
    const currentValue = profile?.[meta.key];
    const draftRaw = draft?.[meta.key];
    const value = normalizeDraftValue(meta.key, draftRaw);

    return {
      ...meta,
      currentDisplay: formatCurrentDisplay(meta.key, currentValue),
      value,
      checked: hasValue(meta.key, value),
    };
  });
}
