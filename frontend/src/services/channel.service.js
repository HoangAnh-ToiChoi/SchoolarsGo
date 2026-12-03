import api from '~/utils/apiClient';

// Vé nghe kênh Realtime riêng của người dùng (BE: channels/)
export const channelService = {
  getUser: () => api.get('/channels/user'),
};
