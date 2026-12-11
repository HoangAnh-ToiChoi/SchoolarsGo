import api from '~/utils/apiClient';

// Scholarships
export const scholarshipService = {
  getAll: (params) => api.get('/scholarships', { params }),
  getById: (idOrSlug) => api.get(`/scholarships/${idOrSlug}`),
  getFeatured: () => api.get('/scholarships/featured'),
  getCountries: () => api.get('/scholarships/countries'),
  // Cần đăng nhập; id là UUID (không nhận slug)
  getEligibility: (id) => api.get(`/scholarships/${id}/eligibility`),
  // Công khai; id là UUID (không nhận slug). Trả tối đa 6 học bổng gần nội dung nhất, không gồm chính nó
  getSimilar: (id) => api.get(`/scholarships/${id}/similar`),
};
