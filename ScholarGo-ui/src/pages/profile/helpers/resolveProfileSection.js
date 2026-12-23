import { ALERTS_ANCHOR } from '~/utils/routes';

export const PROFILE_SECTIONS = [
  { id: 'academic', label: 'Hồ sơ học tập' },
  { id: 'documents', label: 'Tài liệu của tôi' },
  { id: 'alerts', label: 'Nhắc học bổng mới' },
  { id: 'account', label: 'Tài khoản và bảo mật' },
];

const VALID_IDS = new Set(PROFILE_SECTIONS.map((s) => s.id));

// Chuẩn hóa mục đang mở từ URL (?section=academic|documents|alerts|account hoặc #scholarshipAlerts).
// hasExplicitSection cho biết trên mobile nên hiện thẳng mục con hay hiện menu tổng.
export function resolveProfileSection(search = '', hash = '') {
  const params = new URLSearchParams(search);
  const raw = params.get('section');

  if (raw && VALID_IDS.has(raw)) {
    return { section: raw, hasExplicitSection: true };
  }

  if (hash === `#${ALERTS_ANCHOR}`) {
    return { section: 'alerts', hasExplicitSection: true };
  }

  return { section: 'academic', hasExplicitSection: false };
}
