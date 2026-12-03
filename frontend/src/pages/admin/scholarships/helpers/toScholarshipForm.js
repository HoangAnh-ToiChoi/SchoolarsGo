import { EMPTY_FORM } from '~/pages/admin/scholarships/constants';

// Giá trị ban đầu của form: thêm mới thì để trống, sửa thì lấy từ học bổng (ô ngày chỉ nhận yyyy-MM-dd)
export function toScholarshipForm(scholarship) {
  if (!scholarship?.id) return { ...EMPTY_FORM };
  return {
    title: scholarship.title || '',
    provider: scholarship.provider || '',
    country: scholarship.country || '',
    degree: scholarship.degree || '',
    language: scholarship.language || '',
    coverage: scholarship.coverage || '',
    amount: scholarship.amount ?? '',
    deadline: scholarship.deadline ? scholarship.deadline.split('T')[0] : '',
    summary: scholarship.summary || '',
    requirements: scholarship.requirements || '',
    // Cột mảng mã quốc gia → ô chữ "VN, LA"; null (chưa rõ) → ô trống
    eligible_nationalities: (scholarship.eligible_nationalities ?? []).join(', '),
    max_age: scholarship.max_age ?? '',
  };
}
