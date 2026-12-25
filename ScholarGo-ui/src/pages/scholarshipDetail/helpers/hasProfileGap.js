// Có tiêu chí "Chưa rõ" vì hồ sơ thiếu (học bổng có ghi yêu cầu nhưng hồ sơ chưa có) → hiện link cập nhật hồ sơ
export function hasProfileGap(checks = []) {
  return checks.some((check) => check.status === 'unknown' && check.need !== null && check.have === null);
}
