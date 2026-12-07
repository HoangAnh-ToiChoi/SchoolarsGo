import { useEffect } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useDispatch } from 'react-redux';
import toast from 'react-hot-toast';
import { useLocation, useNavigate } from 'react-router-dom';

import { authService } from '~/services/auth.service';
import { loggedIn, loggedOut, sessionLoading } from '~/store/slices/authSlice';
import { ROUTES } from '~/utils/routes';
import { safeRedirectPath } from '~/utils/session';
import { toPayload } from '~/utils/apiPayload';

const getRedirect = search => {
  const requested = new URLSearchParams(search).get('redirect');
  return safeRedirectPath(requested, ROUTES.home);
};

export const useSessionBootstrap = () => {
  const dispatch = useDispatch();

  useEffect(() => {
    if (!localStorage.getItem('scholarsgo.session')) return;

    let active = true;
    authService.getMe()
      .then(response => { if (active) dispatch(loggedIn(response.data.data)); })
      .catch(() => { if (active) dispatch(loggedOut()); })
      .finally(() => { if (active) dispatch(sessionLoading(false)); });

    return () => { active = false; };
  }, [dispatch]);
};

// Cache TanStack Query giữ dữ liệu của người đăng nhập trước (đơn, đã lưu, thông báo): xóa mỗi khi đổi người dùng
export const useLogin = () => {
  const queryClient = useQueryClient();
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const location = useLocation();

  return useMutation({
    mutationFn: data => authService.login(data),
    onSuccess: response => {
      const { user } = response.data.data;
      queryClient.clear();
      dispatch(loggedIn(user));
      toast.success(`Chào mừng ${user.full_name}!`);
      navigate(getRedirect(location.search), { replace: true });
    },
    // Lỗi đăng nhập hiện ngay trên form (trang login đọc `error` của mutation), không toast
  });
};

// Lỗi thuộc bước "nhập mật khẩu để nối Google": hiện trên form nối, không bật toast
const GOOGLE_LINK_ERRORS = ['GOOGLE_LINK_PASSWORD_REQUIRED', 'INVALID_CREDENTIALS', 'LOGIN_TEMP_LOCKED', 'LOGIN_BLOCKED'];

// Đăng nhập bằng Google: token Google đổi lấy phiên của app, sau đó y hệt đăng nhập mật khẩu
export const useGoogleLogin = () => {
  const queryClient = useQueryClient();
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const location = useLocation();

  return useMutation({
    mutationFn: ({ credential, password }) => authService.googleLogin(credential, password),
    onSuccess: response => {
      const { user } = response.data.data;
      queryClient.clear();
      dispatch(loggedIn(user));
      toast.success(`Chào mừng ${user.full_name}!`);
      navigate(getRedirect(location.search), { replace: true });
    },
    // Cần mật khẩu để nối, hoặc nhập sai mật khẩu: GoogleSignInButton hiện ngay trên ô nhập, không toast
    onError: error => {
      if (GOOGLE_LINK_ERRORS.includes(error.code)) return;
      toast.error(error.message || 'Đăng nhập bằng Google thất bại');
    },
  });
};

// Đăng ký không đăng nhập luôn: trang đăng ký đổi sang màn "Kiểm tra hộp thư" (isSuccess), phải xác minh email trước
export const useRegister = () => useMutation({
  mutationFn: data => authService.register(data),
  onError: error => toast.error(error.message || 'Đăng ký thất bại'),
});

// Gửi lại mail xác minh (trang đăng ký, đăng nhập, xác minh). Server luôn trả cùng một câu dù email có hay không
export const useResendVerification = () => useMutation({
  mutationFn: email => authService.resendVerification(email),
  onSuccess: () => toast.success('Nếu email cần xác minh, link mới sẽ tới hộp thư trong vài phút.'),
  onError: error => toast.error(error.message || 'Không gửi lại được, vui lòng thử lại'),
});

export const useLogout = () => {
  const queryClient = useQueryClient();
  const dispatch = useDispatch();
  const navigate = useNavigate();

  return useMutation({
    mutationFn: () => authService.logout(),
    onSettled: () => {
      queryClient.clear();
      dispatch(loggedOut());
      navigate(ROUTES.home);
    },
  });
};

export const useAccount = options => useQuery({ queryKey: ['auth', 'account'], queryFn: () => authService.getAccount().then(toPayload), ...options });
export const useSessions = options => useQuery({ queryKey: ['auth', 'sessions'], queryFn: () => authService.getSessions().then(toPayload), ...options });

export const useEndSession = () => {
  const queryClient = useQueryClient();
  return useMutation({ mutationFn: id => authService.endSession(id), onSuccess: () => queryClient.invalidateQueries({ queryKey: ['auth', 'sessions'] }) });
};

export const useForgotPassword = () => useMutation({
  mutationFn: email => authService.forgotPassword(email),
  onError: error => toast.error(error.message || 'Có lỗi xảy ra, vui lòng thử lại'),
});

export const useResetPassword = () => {
  const navigate = useNavigate();
  return useMutation({
    mutationFn: ({ token, password }) => authService.resetPassword(token, password),
    onSuccess: () => { toast.success('Đặt lại mật khẩu thành công! Vui lòng đăng nhập.'); navigate(ROUTES.login); },
    onError: error => toast.error(error.message || 'Token không hợp lệ hoặc đã hết hạn'),
  });
};
