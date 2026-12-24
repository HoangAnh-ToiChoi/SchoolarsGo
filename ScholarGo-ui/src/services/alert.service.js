import api from '~/utils/apiClient';

// Theo dõi bộ lọc học bổng
export const alertService = {
  getAll: () => api.get('/alerts'),
  create: (filters) => api.post('/alerts', { filters }),
  setEnabled: (id, enabled) => api.patch(`/alerts/${id}`, { enabled }),
  remove: (id) => api.delete(`/alerts/${id}`),
  setLimit: (limit) => api.put('/alerts/limit', { limit }),
};
