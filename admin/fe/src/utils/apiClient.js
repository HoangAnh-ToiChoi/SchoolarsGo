import axios from 'axios';

import { API_BASE_URL } from '~/utils/constants';
import { endSession } from '~/utils/queryClient';

const REFRESH_URL = '/auth/refresh';
const NO_REFRESH = ['/auth/login', REFRESH_URL, '/auth/logout'];
// Cookie access sống 15 phút rồi trình duyệt tự xóa: server báo MISSING, vẫn phải thử làm mới bằng cookie refresh
const REFRESHABLE_CODES = ['ACCESS_TOKEN_EXPIRED', 'ACCESS_TOKEN_MISSING'];
const RACE_WAIT_MS = 250;

const api = axios.create({ baseURL: API_BASE_URL, withCredentials: true });

let refreshPromise = null;

// Nhiều request cùng hết hạn một lúc chỉ gọi làm mới một lần
function refreshOnce() {
  refreshPromise ??= axios
    .post(`${API_BASE_URL}${REFRESH_URL}`, null, { withCredentials: true })
    .catch(waitWhenRace)
    .finally(() => { refreshPromise = null; });
  return refreshPromise;
}

// Tab khác vừa làm mới xong: cookie mới đã có sẵn, chờ một nhịp rồi gọi lại request cũ là được
function waitWhenRace(error) {
  if (error.response?.data?.code !== 'REFRESH_RACE') throw error;
  return new Promise((resolve) => { setTimeout(resolve, RACE_WAIT_MS); });
}

/** Lỗi gửi cho hook: message tiếng Việt của server + status + code. */
function toApiError({ response }) {
  if (!response) return new Error('Không thể kết nối máy chủ, vui lòng kiểm tra kết nối mạng');
  const { status, data } = response;
  return Object.assign(new Error(data?.message || 'Có lỗi xảy ra, vui lòng thử lại'), { status, code: data?.code });
}

async function handleError(error) {
  const { response, config } = error;
  const isAuthCall = NO_REFRESH.some((path) => config?.url === path);
  if (response?.status !== 401 || isAuthCall) throw toApiError(error);

  const canRetry = REFRESHABLE_CODES.includes(response.data?.code) && !config.hasRetried;
  if (canRetry) {
    try {
      await refreshOnce();
      return await api({ ...config, hasRetried: true });
    } catch (retryError) {
      // Refresh hỏng thì hết phiên; request gọi lại hỏng thì đã đi qua handleError nên là lỗi thường
      if (!axios.isAxiosError(retryError)) throw retryError;
      if (!retryError.response) throw toApiError(retryError);
    }
  }

  endSession();
  throw toApiError(error);
}

api.interceptors.response.use((response) => response, handleError);

export default api;
