import { ELIGIBILITY_CRITERION_LABELS, ELIGIBILITY_DETAIL, ELIGIBILITY_STATUS } from '~/pages/scholarshipDetail/constants';
import { formatCountryList } from '~/utils/nationality';

// API (và bản demo) trả quốc tịch bằng mã ISO ("VN, LA"): chỉ đổi sang tên nước lúc hiển thị
function displayValue(criterion, value) {
  if (value === null || criterion !== 'nationality') return value;
  return formatCountryList(value);
}

// "Yêu cầu: 6.5 · Hồ sơ: 7.0"; need null = học bổng không ghi, have null = hồ sơ thiếu
function describeCheck({ criterion, need, have }) {
  const shownNeed = displayValue(criterion, need);
  const shownHave = displayValue(criterion, have);

  if (shownNeed === null) return ELIGIBILITY_DETAIL.noRequirement;
  if (shownHave === null) return `Yêu cầu: ${shownNeed} · ${ELIGIBILITY_DETAIL.noProfileValue}`;
  return `Yêu cầu: ${shownNeed} · Hồ sơ: ${shownHave}`;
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
