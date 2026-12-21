// Tính tổng số điều kiện đạt / tổng số điều kiện đang xét cho dòng "Bạn đạt X/Y điều kiện".
export function summarizeEligibility(checks) {
  if (!Array.isArray(checks) || checks.length === 0) return { met: 0, total: 0 };

  const relevant = checks.filter((c) => c?.status && c.status !== 'not_required');
  const pool = relevant.length > 0 ? relevant : checks;
  const met = pool.filter((c) => c?.status === 'met').length;

  return { met, total: pool.length };
}
