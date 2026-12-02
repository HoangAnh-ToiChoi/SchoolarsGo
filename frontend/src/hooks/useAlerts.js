import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useSelector } from 'react-redux';
import { useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';

import { alertService } from '~/services/alert.service';
import { selectAuthLoading, selectIsAuthenticated } from '~/store/slices/authSlice';
import { ROUTES } from '~/utils/routes';
import { toQueryString } from '~/utils/scholarshipFilter';
import { toPayload } from '~/utils/apiPayload';
import { buildLoginUrl } from '~/utils/session';

const KEY = ['alerts'];

export function useAlerts() {
  const isAuthenticated = useSelector(selectIsAuthenticated);
  return useQuery({
    queryKey: KEY,
    queryFn: () => alertService.getAll().then(toPayload),
    enabled: isAuthenticated,
  });
}

// Chưa đăng nhập thì sang trang đăng nhập, xong quay về trang chủ với đúng bộ lọc đang đặt
export function useFollowFilters() {
  const isAuthenticated = useSelector(selectIsAuthenticated);
  const isAuthLoading = useSelector(selectAuthLoading);
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const create = useMutation({
    mutationFn: (filters) => alertService.create(filters),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: KEY });
      toast.success('Đã theo dõi. Có học bổng mới khớp, chuông sẽ báo bạn.');
    },
    onError: (error) => toast.error(error.message || 'Không theo dõi được, vui lòng thử lại'),
  });

  const follow = (filters) => {
    if (isAuthenticated) return create.mutate(filters);
    // base '/' vì navigate() tự gắn basename
    return navigate(buildLoginUrl({ base: '/', pathname: ROUTES.home, search: toQueryString(filters) }));
  };

  return { follow, isPending: create.isPending || isAuthLoading };
}

export function useToggleAlert() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, enabled }) => alertService.setEnabled(id, enabled),
    onSuccess: (_, { enabled }) => toast.success(enabled ? 'Đã bật theo dõi' : 'Đã tắt theo dõi'),
    onError: (error) => toast.error(error.message || 'Không đổi được trạng thái theo dõi'),
    // Lỗi cũng tải lại: theo dõi có thể đã bị xóa ở thiết bị khác (404).
    // Trả promise để nút còn khóa tới khi danh sách mới về, không bấm nhầm theo trạng thái cũ
    onSettled: () => queryClient.invalidateQueries({ queryKey: KEY }),
  });
}

export function useDeleteAlert() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id) => alertService.remove(id),
    onSuccess: () => {
      // Thông báo cũ của theo dõi này đổi sang câu chung (alert = null)
      queryClient.invalidateQueries({ queryKey: ['notifications'] });
      toast.success('Đã xóa theo dõi');
    },
    onError: (error) => toast.error(error.message || 'Xóa theo dõi thất bại'),
    onSettled: () => queryClient.invalidateQueries({ queryKey: KEY }),
  });
}
