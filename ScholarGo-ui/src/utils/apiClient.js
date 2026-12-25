import axios from 'axios';

import { API_BASE_URL } from '~/utils/constants';
import { store } from '~/store';
import { loggedOut } from '~/store/slices/authSlice';
import { buildLoginUrl } from '~/utils/session';

const api = axios.create({
  baseURL: API_BASE_URL,
  withCredentials: true,
  headers: { 'Content-Type': 'application/json' },
});

api.interceptors.request.use((config) => {
  // Để trình duyệt tự gắn boundary multipart/form-data khi gửi FormData
  if (typeof FormData !== 'undefined' && config.data instanceof FormData && config.headers) {
    if (typeof config.headers.delete === 'function') config.headers.delete('Content-Type');
    else delete config.headers['Content-Type'];
  }
  return config;
});

let refreshPromise;
const NO_REFRESH = ['/auth/login', '/auth/register', '/auth/refresh', '/auth/logout'];

const refreshOnce = () => {
  if (!refreshPromise) {
    refreshPromise = axios.post(`${API_BASE_URL}/auth/refresh`, null, { withCredentials: true })
      .finally(() => { refreshPromise = null; });
  }
  return refreshPromise;
};

// Cookie accessToken sống 15 phút rồi trình duyệt tự xóa: lúc đó server báo MISSING chứ không phải EXPIRED, vẫn phải thử làm mới bằng refreshToken.
export const REFRESHABLE_CODES = ['ACCESS_TOKEN_EXPIRED', 'ACCESS_TOKEN_MISSING'];

const canRefresh = url => !NO_REFRESH.some(path => url?.includes(path));

const sessionEnded = code => {
  store.dispatch(loggedOut());
  localStorage.removeItem('scholarsgo.session');

  const { pathname, search, hash } = window.location;
  // Tải lại cả trang: cache TanStack Query của phiên cũ cũng mất theo
  window.location.assign(buildLoginUrl({ base: import.meta.env.BASE_URL, pathname, search, hash, code }));
};

api.interceptors.response.use(response => response, async function(error) {
  if (axios.isCancel(error)) return Promise.reject(error);
  const { response, config } = error;
  if (!response) return Promise.reject(new Error('Không thể kết nối máy chủ, vui lòng kiểm tra kết nối internet'));
  const { status, data } = response;

  if (status === 401 && REFRESHABLE_CODES.includes(data?.code) && config && !config._authRetried && canRefresh(config.url)) {
    config._authRetried = true;
    try {
      await refreshOnce();
      return api(config);
    } catch (refreshError) {
      if (refreshError.response?.data?.code === 'REFRESH_RACE' && !config._raceRetried) {
        config._raceRetried = true;
        await new Promise(resolve => setTimeout(resolve, 250));
        config._authRetried = false;
        return api(config);
      }

      sessionEnded(refreshError.response?.data?.code);
      return Promise.reject(error);
    }
  }

  if (status === 401 && data?.code === 'SESSION_REVOKED') sessionEnded(data.code);
  // Phiên của tài khoản chưa xác minh email (mở trước khi bật xác minh): về trang đăng nhập để gửi lại mail.
  // Riêng /auth/login thì để form đăng nhập tự hiện nút gửi lại
  if (status === 403 && data?.code === 'EMAIL_NOT_VERIFIED' && !config?.url?.includes('/auth/login')) sessionEnded(data.code);
  // `details` (errors của server) mang số liệu cho FE, vd. số giây còn bị khóa đăng nhập; 429 giữ thông báo của server
  if (status === 429) return Promise.reject(Object.assign(new Error(data?.message || 'Quá nhiều yêu cầu, vui lòng thử lại sau'), { status, code: data?.code, details: data?.errors }));
  if (data?.message) return Promise.reject(Object.assign(new Error(data.message), { status, code: data.code, details: data.errors }));

  return Promise.reject(error);
});

// Bản demo (GitHub Pages) trả dữ liệu minh họa. Tải lười để bản thật không chở dữ liệu demo trong chunk đầu
async function lazyDemoAdapter(config) {
  const { demoAdapter } = await import('~/utils/demo/demoAdapter');
  return demoAdapter(config);
}

if (import.meta.env.VITE_DEMO_MODE === 'true') api.defaults.adapter = lazyDemoAdapter;

export default api;
