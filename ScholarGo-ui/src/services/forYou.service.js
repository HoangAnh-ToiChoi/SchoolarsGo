import api from '~/utils/apiClient';

// Học bổng hợp người dùng nhất (CV + lượt xem / lưu / đơn), cùng bộ lọc với danh sách
export const forYouService = {
  getForYou: (params) => api.get('/forYou', { params }),
};
