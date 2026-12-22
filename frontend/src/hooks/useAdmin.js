import { useQuery } from '@tanstack/react-query';

import adminService from '~/services/admin.service';
import { useNotifyMutation } from '~/hooks/useNotifyMutation';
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
  useNotifyMutation(({ id, role }) => adminService.updateUserRole(id, role), {
    invalidate: [USERS_KEY],
    success: 'Đã cập nhật role',
    failure: 'Cập nhật thất bại',
  });

export const useUpdateUserStatus = () =>
  useNotifyMutation(({ id, isActive }) => adminService.updateUserStatus(id, isActive), {
    invalidate: [USERS_KEY],
    success: 'Đã cập nhật trạng thái',
    failure: 'Cập nhật thất bại',
  });

export const useUnlockUserLogin = () =>
  useNotifyMutation((id) => adminService.unlockUserLogin(id), {
    invalidate: [USERS_KEY],
    success: 'Đã mở khóa đăng nhập',
    failure: 'Mở khóa thất bại',
  });

export const useAdminCreateScholarship = () =>
  useNotifyMutation((data) => adminService.createScholarship(data), {
    invalidate: CREATED_KEYS,
    success: 'Đã thêm học bổng',
    failure: 'Tạo thất bại',
  });

export const useAdminUpdateScholarship = () =>
  useNotifyMutation(({ id, ...data }) => adminService.updateScholarship(id, data), {
    invalidate: SCHOLARSHIP_KEYS,
    success: 'Đã cập nhật học bổng',
    failure: 'Cập nhật thất bại',
  });

export const useAdminToggleFeatured = () =>
  useNotifyMutation(({ id, isFeatured }) => adminService.toggleFeatured(id, isFeatured), {
    invalidate: [SCHOLARSHIPS_KEY, ['scholarship']],
    success: 'Đã cập nhật nổi bật',
    failure: 'Cập nhật thất bại',
  });

export const useAdminDeleteScholarship = () =>
  useNotifyMutation((id) => adminService.deleteScholarship(id), {
    invalidate: SCHOLARSHIP_KEYS,
    success: 'Đã xóa học bổng',
    failure: 'Xóa thất bại',
  });
