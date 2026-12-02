import { ELIGIBILITY_CRITERION_LABELS, ELIGIBILITY_DETAIL, ELIGIBILITY_STATUS } from '~/pages/scholarshipDetail/constants';

// "Yêu cầu: 6.5 · Hồ sơ: 7.0"; need null = học bổng không ghi, have null = hồ sơ thiếu
function describeCheck({ need, have }) {
  if (need === null) return ELIGIBILITY_DETAIL.noRequirement;
  if (have === null) return `Yêu cầu: ${need} · ${ELIGIBILITY_DETAIL.noProfileValue}`;
  return `Yêu cầu: ${need} · Hồ sơ: ${have}`;
}

// Mỗi tiêu chí một dòng: tên, nhãn + tông màu trạng thái, chi tiết. Trạng thái lạ coi như "Chưa rõ"
export function buildEligibilityRows(checks = []) {
  return checks.map((check) => {
    const status = ELIGIBILITY_STATUS[check.status] ?? ELIGIBILITY_STATUS.unknown;
    const label = ELIGIBILITY_CRITERION_LABELS[check.criterion] ?? check.criterion;
    const detail = describeCheck(check);

    return { criterion: check.criterion, label, statusLabel: status.label, tone: status.tone, detail };
  });
}
