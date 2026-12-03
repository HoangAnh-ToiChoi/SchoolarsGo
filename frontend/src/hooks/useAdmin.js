import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import toast from 'react-hot-toast';

import adminService from '~/services/admin.service';
import { RECOMMEND_KEY } from '~/hooks/useRecommend';
import { toPage, toPayload } from '~/utils/apiPayload';
import { ELIGIBILITY_KEY } from '~/utils/constants';

const USERS_KEY = ['admin', 'users'];
const SCHOLARSHIPS_KEY = ['scholarships'];
// Thêm học bổng: danh sách (kể cả nổi bật), quốc gia và gợi ý có thể đổi
const CREATED_KEYS = [SCHOLARSHIPS_KEY, ['countries'], RECOMMEND_KEY];
// Sửa / xóa học bổng: trang chi tiết, đã lưu, danh sách + chi tiết đơn và gợi ý cũng nhúng dữ liệu học bổng;
// kết quả "Bạn có đủ điều kiện?" tính từ yêu cầu của học bổng (bậc học, quốc tịch, tuổi…)
const SCHOLARSHIP_KEYS = [...CREATED_KEYS, ['scholarship'], ['saved'], ['applications'], ['application'], ELIGIBILITY_KEY];

// Mọi thao tác admin cùng một nhịp: gọi API → làm mới danh sách liên quan → báo kết quả
function useAdminMutation(mutationFn, { invalidate, success, failure }) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn,
    onSuccess: () => {
      const keys = Array.isArray(invalidate[0]) ? invalidate : [invalidate];
      keys.forEach((queryKey) => qc.invalidateQueries({ queryKey }));
      toast.success(success);
    },
    onError: (e) => toast.error(e.message || failure),
  });
}

export const useAdminStats = () =>
  useQuery({
    queryKey: ['admin', 'stats'],
    queryFn: () => adminService.getStats().then(toPayload),
  });

export const useAdminChartStats = () =>
  useQuery({
    queryKey: ['admin', 'stats', 'chart'],
    queryFn: () => adminService.getChartStats().then(toPayload),
  });

export const useAdminUsers = (filters) =>
  useQuery({
    queryKey: [...USERS_KEY, filters],
    queryFn: () => adminService.getUsers(filters).then(toPage),
    placeholderData: (prev) => prev,
  });

export const useUpdateUserRole = () =>
  useAdminMutation(({ id, role }) => adminService.updateUserRole(id, role), {
    invalidate: USERS_KEY,
    success: 'Đã cập nhật role',
    failure: 'Cập nhật thất bại',
  });

export const useUpdateUserStatus = () =>
  useAdminMutation(({ id, isActive }) => adminService.updateUserStatus(id, isActive), {
    invalidate: USERS_KEY,
    success: 'Đã cập nhật trạng thái',
    failure: 'Cập nhật thất bại',
  });

export const useUnlockUserLogin = () =>
  useAdminMutation((id) => adminService.unlockUserLogin(id), {
    invalidate: USERS_KEY,
    success: 'Đã mở khóa đăng nhập',
    failure: 'Mở khóa thất bại',
  });

export const useAdminCreateScholarship = () =>
  useAdminMutation((data) => adminService.createScholarship(data), {
    invalidate: CREATED_KEYS,
    success: 'Đã thêm học bổng',
    failure: 'Tạo thất bại',
  });

export const useAdminUpdateScholarship = () =>
  useAdminMutation(({ id, ...data }) => adminService.updateScholarship(id, data), {
    invalidate: SCHOLARSHIP_KEYS,
    success: 'Đã cập nhật học bổng',
    failure: 'Cập nhật thất bại',
  });

export const useAdminToggleFeatured = () =>
  useAdminMutation(({ id, isFeatured }) => adminService.toggleFeatured(id, isFeatured), {
    invalidate: [SCHOLARSHIPS_KEY, ['scholarship']],
    success: 'Đã cập nhật nổi bật',
    failure: 'Cập nhật thất bại',
  });

export const useAdminDeleteScholarship = () =>
  useAdminMutation((id) => adminService.deleteScholarship(id), {
    invalidate: SCHOLARSHIP_KEYS,
    success: 'Đã xóa học bổng',
    failure: 'Xóa thất bại',
  });
