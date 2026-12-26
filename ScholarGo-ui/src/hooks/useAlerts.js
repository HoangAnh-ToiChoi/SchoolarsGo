import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useSelector } from 'react-redux';
import { useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';

import { useProfile } from '~/hooks/useProfile';
import { alertService } from '~/services/alert.service';
import { selectAuthLoading, selectIsAuthenticated } from '~/store/slices/authSlice';
import { ROUTES } from '~/utils/routes';
import { summarizeFilters, toQueryString } from '~/utils/scholarshipFilter';
import { ALERT_MAX_PER_USER } from '~/utils/constants';

const PROFILE_KEY = ['profile'];
import { toPayload } from '~/utils/apiPayload';
import { buildLoginUrl } from '~/utils/session';

const KEY = ['alerts'];

export const alertsQuery = {
  queryKey: KEY,
  queryFn: () => alertService.getAll().then(toPayload),
};

/** `enabled: false`: bảng bộ lọc đang đóng thì chưa tải. */
export function useAlerts({ enabled = true } = {}) {
  const isAuthenticated = useSelector(selectIsAuthenticated);
  return useQuery({ ...alertsQuery, enabled: isAuthenticated && enabled });
}

// Chưa đăng nhập thì sang trang đăng nhập, xong quay về trang chủ với đúng bộ lọc đang đặt
export function useFollowFilters() {
  const isAuthenticated = useSelector(selectIsAuthenticated);
  const isAuthLoading = useSelector(selectAuthLoading);
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const create = useMutation({
    mutationFn: (filters) => alertService.create(filters),
    onSuccess: (response) => {
      queryClient.invalidateQueries({ queryKey: KEY });
      // Đã đủ giới hạn thì backend xóa theo dõi cũ nhất để nhường chỗ: nói rõ bộ lọc nào bị thay
      const replaced = toPayload(response)?.replaced ?? [];
      if (replaced.length === 0) return toast.success('Đã theo dõi. Có học bổng mới khớp, chuông sẽ báo bạn.');
      queryClient.invalidateQueries({ queryKey: ['notifications'] });
      const names = replaced.map((alert) => summarizeFilters(alert.filters)).join('; ');
      return toast.success(`Đã theo dõi. Đã đủ giới hạn nên bộ lọc cũ nhất (${names}) đã được xóa.`);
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

/** Số bộ lọc theo dõi tối đa người dùng đã chọn (1 / 3 / 5), chưa chọn = 5. Đọc từ GET /profile. */
export function useAlertLimit({ enabled = true } = {}) {
  const isAuthenticated = useSelector(selectIsAuthenticated);
  const { data: profile } = useProfile({ enabled: isAuthenticated && enabled });
  return profile?.alert_limit ?? ALERT_MAX_PER_USER;
}

// Hạ giới hạn: backend xóa ngay bộ lọc cũ nhất cho vừa, báo lại bao nhiêu bộ lọc đã xóa
export function useSetAlertLimit() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (limit) => alertService.setLimit(limit).then(toPayload),
    onSuccess: ({ limit, removed }) => {
      const suffix = removed.length > 0 ? `, đã xóa ${removed.length} bộ lọc cũ nhất` : '';
      toast.success(`Theo dõi tối đa ${limit} bộ lọc${suffix}.`);
      if (removed.length > 0) queryClient.invalidateQueries({ queryKey: ['notifications'] });
    },
    onError: (error) => toast.error(error.message || 'Không đổi được giới hạn theo dõi'),
    onSettled: () => Promise.all([KEY, PROFILE_KEY].map((queryKey) => queryClient.invalidateQueries({ queryKey }))),
  });
}
