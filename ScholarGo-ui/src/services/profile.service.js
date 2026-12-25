import api from '~/utils/apiClient';

// Profile
export const profileService = {
  getProfile: () => api.get('/profile'),
  updateProfile: (data) => api.put('/profile', data),
  parseCv: (formData, signal) => api.post('/profile/cv', formData, { signal }),
};
