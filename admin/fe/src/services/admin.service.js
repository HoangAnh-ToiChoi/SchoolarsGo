import api from '~/utils/apiClient';

const adminService = {
  getSummary: () => api.get('/stats/summary'),
  getCharts: () => api.get('/stats/charts'),

  // resource: users | scholarships | applications | ingestionRuns | notifications | notifications/outbox | sessions | auditLogs
  getList: (resource, filters) => api.get(`/${resource}`, { params: filters }),

  updateUserRole: (id, role) => api.patch(`/users/${id}/role`, { role }),
  updateUserStatus: (id, isActive) => api.patch(`/users/${id}/status`, { isActive }),
  unlockUserLogin: (id) => api.post(`/users/${id}/unlockLogin`),

  getScholarship: (id) => api.get(`/scholarships/${id}`),
  createScholarship: (data) => api.post('/scholarships', data),
  updateScholarship: (id, data) => api.patch(`/scholarships/${id}`, data),
  toggleFeatured: (id, isFeatured) => api.patch(`/scholarships/${id}/featured`, { isFeatured }),
  deleteScholarship: (id) => api.delete(`/scholarships/${id}`),

  revokeSession: (id) => api.delete(`/sessions/${id}`),

  // job: simulateNewScholarships | simulateDeadline | simulateDigest | flushOutbox | all | ingestion (chạy ngay ở ScholarGo-api)
  runJob: (job) => api.post(`/jobs/${job}/run`),
  getNotificationStats: () => api.get('/notifications/stats'),
  getIngestionStatus: () => api.get('/jobs/ingestion/status'),
};

export default adminService;
