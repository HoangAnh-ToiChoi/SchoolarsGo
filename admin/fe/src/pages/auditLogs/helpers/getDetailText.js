import { FIELD_LABELS, ROLE_LABELS } from '~/pages/auditLogs/constants';
import { labelOf } from '~/utils/scholarship';

const DETAIL_TEXT = {
  user_role_changed: ({ from, to }) => `Từ ${labelOf(ROLE_LABELS, from)} thành ${labelOf(ROLE_LABELS, to)}`,
  session_revoked: ({ device }) => (device ? `Thiết bị ${device}` : ''),
  scholarship_updated: ({ fields = [] }) => `Sửa ${fields.map((field) => labelOf(FIELD_LABELS, field)).join(', ')}`,
  scholarship_featured: ({ featured }) => (featured ? 'Đặt nổi bật' : 'Bỏ nổi bật'),
};

/** Câu giải thích thêm dưới tên thao tác; thao tác không có gì thêm thì trả chuỗi rỗng. */
export function getDetailText({ action, details }) {
  const toText = DETAIL_TEXT[action];
  return toText ? toText(details ?? {}) : '';
}
