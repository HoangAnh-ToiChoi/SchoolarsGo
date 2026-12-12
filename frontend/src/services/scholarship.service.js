import api from '~/utils/apiClient';

// Scholarships
export const scholarshipService = {
  getAll: (params) => api.get('/scholarships', { params }),
  // slug đến từ URL trang nên mã hóa: "../profile" hay "a?b" không được đổi API mà request gọi tới
  getById: (idOrSlug) => api.get(`/scholarships/${encodeURIComponent(idOrSlug)}`),
  getFeatured: () => api.get('/scholarships/featured'),
  getCountries: () => api.get('/scholarships/countries'),
  // Cần đăng nhập; id là UUID (không nhận slug)
  getEligibility: (id) => api.get(`/scholarships/${encodeURIComponent(id)}/eligibility`),
  // Công khai; id là UUID (không nhận slug). Trả tối đa 6 học bổng gần nội dung nhất, không gồm chính nó
  getSimilar: (id) => api.get(`/scholarships/${encodeURIComponent(id)}/similar`),
};
