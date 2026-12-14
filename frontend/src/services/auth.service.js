import api from '~/utils/apiClient';

// Auth
export const authService = {
  register: (data) => api.post('/auth/register', data),
  login: (data) => api.post('/auth/login', data),
  // password chỉ gửi khi nối Google vào tài khoản mật khẩu đã có (lần đầu)
  googleLogin: (credential, password) => api.post('/auth/google', { credential, password }),
  logout: () => api.post('/auth/logout'),
  getMe: () => api.get('/auth/me'),
  refresh: () => api.post('/auth/refresh'),
  getAccount: () => api.get('/auth/account'),
  getSessions: () => api.get('/auth/sessions'),
  endSession: (id) => api.delete(`/auth/sessions/${id}`),
  changePassword: (data) => api.patch('/auth/password', data),
  forgotPassword: (email) => api.post('/auth/forgotPassword', { email }),
  resetPassword: (token, password) => api.post('/auth/resetPassword', { token, password }),
  verifyEmail: (token) => api.post('/auth/verifyEmail', { token }),
  resendVerification: (email) => api.post('/auth/resendVerification', { email }),
};
