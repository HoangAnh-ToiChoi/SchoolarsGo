import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import toast from 'react-hot-toast';

import { profileService } from '~/services/profile.service';
import { documentService } from '~/services/document.service';
import { useNotifyMutation } from '~/hooks/useNotifyMutation';
import { RECOMMEND_KEY } from '~/hooks/useRecommend';
import { toPayload } from '~/utils/apiPayload';
import { ELIGIBILITY_KEY, SCHOLARSHIPS_KEY } from '~/utils/constants';

// Tài liệu (CV, bảng điểm…) cũng là đầu vào của gợi ý
const DOCUMENT_KEYS = [['documents'], RECOMMEND_KEY];

// Đọc CV ghi vào hồ sơ và lưu file: điều kiện, gợi ý và thứ tự ưu tiên ở trang Khám phá đều phải tính lại
export const CV_READ_KEYS = [['profile'], ...DOCUMENT_KEYS, ELIGIBILITY_KEY, SCHOLARSHIPS_KEY];

export const profileQuery = {
  queryKey: ['profile'],
  queryFn: () => profileService.getProfile().then(toPayload),
};

export const useProfile = (options = {}) => useQuery({ ...profileQuery, ...options });

export const useUpdateProfile = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (data) => profileService.updateProfile(data),
    onSuccess: (response) => {
      queryClient.setQueryData(['profile'], toPayload(response));
      // Kết quả "Bạn có đủ điều kiện?" tính từ hồ sơ nên phải tính lại
      queryClient.invalidateQueries({ queryKey: ELIGIBILITY_KEY });
      // Gợi ý chấm điểm theo hồ sơ: đổi hồ sơ thì danh sách gợi ý cũ không còn đúng
      queryClient.invalidateQueries({ queryKey: RECOMMEND_KEY });
      // Thứ tự ưu tiên ở trang Khám phá cũng dựa trên hồ sơ (nước, ngành, bậc muốn học)
      queryClient.invalidateQueries({ queryKey: SCHOLARSHIPS_KEY });
      toast.success('Cập nhật profile thành công');
    },
    onError: (error) => {
      toast.error(error.message || 'Cập nhật thất bại');
    },
  });
};

export const useDocuments = () => {
  return useQuery({
    queryKey: ['documents'],
    queryFn: () => documentService.getAll().then(toPayload),
  });
};

export const useUploadDocument = () =>
  useNotifyMutation(
    ({ file, type }) => {
      const formData = new FormData();
      formData.append('type', type);
      formData.append('file', file);

      return documentService.upload(formData);
    },
    { invalidate: DOCUMENT_KEYS, success: 'Đã tải tệp lên', failure: 'Tải tệp thất bại' },
  );

export const useDeleteDocument = () =>
  useNotifyMutation((id) => documentService.remove(id), {
    invalidate: DOCUMENT_KEYS,
    success: 'Xóa document thành công',
    failure: 'Xóa thất bại',
  });
