import { safeUrl } from '~/utils/security';

import { getSourceLink } from './getSourceLink';

/**
 * Việc làm tiếp được với một nguồn: `{ saveId, officialUrl }`, thiếu cái nào thì null (không hiện nút sẽ báo lỗi).
 * - saveId: chỉ học bổng có trang trong ScholarsGo mới lưu được;
 * - officialUrl: trang chính thức do chatbot gửi, hoặc chính link nguồn khi học bổng chưa có trong ScholarsGo.
 */
export function getSourceActions(source) {
  if (source?.kind !== 'scholarship') return { saveId: null, officialUrl: null };

  const link = getSourceLink(source);
  return {
    saveId: link?.to && source.scholarshipId ? source.scholarshipId : null,
    officialUrl: safeUrl(source.officialUrl) ?? link?.href ?? null,
  };
}
