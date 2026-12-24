import api from '~/utils/apiClient';

// Notifications (chuông trên header)
export const notificationService = {
  getAll: (params) => api.get('/notifications', { params }),
  markAllRead: () => api.patch('/notifications/readAll'),
  // Bấm vào thông báo: đánh dấu đã đọc + ghi lượt mở (đo hiệu quả từng mức)
  open: (id) => api.post(`/notifications/${id}/open`),
  // "Không quan tâm" (chỉ gợi ý hợp hồ sơ / theo thói quen): ẩn khỏi chuông, lần sau ít gợi ý kiểu này
  dismiss: (id) => api.post(`/notifications/${id}/dismiss`),
  // Kênh của 4 loại thông báo: instant | digest | bell | off
  getPreferences: () => api.get('/notifications/preferences'),
  updatePreferences: (changes) => api.put('/notifications/preferences', changes),
};
