// Tính số điều kiện đạt / số điều kiện học bổng có yêu cầu cho dòng "Bạn đạt X/Y điều kiện".
// Trạng thái khớp hợp đồng API GET /scholarships/:id/eligibility ('pass' | 'fail' | 'unknown').
// need null = học bổng không ghi yêu cầu (API vẫn trả 'unknown'): không tính, để người đạt hết không thấy "2/5".
export function summarizeEligibility(checks) {
  if (!Array.isArray(checks)) return { met: 0, total: 0 };

  const required = checks.filter((check) => check.need !== null);
  const met = required.filter((check) => check.status === 'pass').length;

  return { met, total: required.length };
}
