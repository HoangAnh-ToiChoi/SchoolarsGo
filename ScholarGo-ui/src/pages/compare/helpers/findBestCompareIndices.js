const COVERAGE_RANK = {
  Full: 4,
  'Full funding': 4,
  'Full Tuition': 3,
  Tuition: 2,
  Partial: 2,
  'Partial funding': 2,
  Stipend: 1,
  Accommodation: 1,
};

function pickExtremumIndices(values, mode) {
  const numeric = values
    .map((val, idx) => ({ val, idx }))
    .filter((entry) => typeof entry.val === 'number' && Number.isFinite(entry.val));

  if (numeric.length < 2) return new Set();

  const target = mode === 'max'
    ? Math.max(...numeric.map((e) => e.val))
    : Math.min(...numeric.map((e) => e.val));

  const winners = numeric.filter((e) => e.val === target).map((e) => e.idx);
  // Nếu mọi cột đều bằng nhau thì không tô nổi để tránh nhiễu mắt
  if (winners.length === numeric.length) return new Set();
  return new Set(winners);
}

// Tính ô tốt nhất ở mỗi hàng so sánh để tô nền hồng nhạt UI 2.0 (bg-brand-50 font-bold):
// - deadline: hạn xa nhất còn mở (nhiều thời gian chuẩn bị nhất)
// - amount: giá trị cao nhất (khi cùng đơn vị tiền tệ)
// - coverage: mức tài trợ rộng nhất (Toàn phần > Bán phần)
// - min_gpa / min_ielts: yêu cầu đầu vào thấp nhất (dễ đạt hơn)
export function findBestCompareIndices(scholarships, today = new Date()) {
  if (!Array.isArray(scholarships) || scholarships.length < 2) return {};

  const nowMs = today.getTime();
  const deadlines = scholarships.map((s) => {
    if (!s?.deadline) return null;
    const t = new Date(s.deadline).getTime();
    return Number.isNaN(t) || t < nowMs ? null : t;
  });

  const currencies = new Set(scholarships.map((s) => (s?.amount ? s.currency || 'USD' : null)).filter(Boolean));
  const amounts = currencies.size <= 1
    ? scholarships.map((s) => (s?.amount ? Number(s.amount) : null))
    : [];

  const coverages = scholarships.map((s) => COVERAGE_RANK[s?.coverage] ?? null);
  const gpas = scholarships.map((s) => (s?.min_gpa !== null && s?.min_gpa !== undefined && s?.min_gpa !== '' ? Number(s.min_gpa) : null));
  const ielts = scholarships.map((s) => (s?.min_ielts !== null && s?.min_ielts !== undefined && s?.min_ielts !== '' ? Number(s.min_ielts) : null));

  return {
    deadline: pickExtremumIndices(deadlines, 'max'),
    amount: pickExtremumIndices(amounts, 'max'),
    coverage: pickExtremumIndices(coverages, 'max'),
    min_gpa: pickExtremumIndices(gpas, 'min'),
    min_ielts: pickExtremumIndices(ielts, 'min'),
  };
}
