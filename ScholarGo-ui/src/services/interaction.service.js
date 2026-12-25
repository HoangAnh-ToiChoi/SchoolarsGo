import api from '~/utils/apiClient';

// Hành động của người dùng dùng để cá nhân hóa danh sách học bổng
export const interactionService = {
  recordView: (scholarshipId) => api.post('/interactions/views', { scholarship_id: scholarshipId }),
};
