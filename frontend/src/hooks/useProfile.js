import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import toast from 'react-hot-toast';

import { profileService } from '~/services/profile.service';
import { documentService } from '~/services/document.service';
import { FOR_YOU_KEY } from '~/hooks/useForYou';
import { RECOMMEND_KEY } from '~/hooks/useRecommend';
import { toPayload } from '~/utils/apiPayload';
import { ELIGIBILITY_KEY } from '~/utils/constants';

export const useProfile = (options = {}) => {
  return useQuery({
    queryKey: ['profile'],
    queryFn: () => profileService.getProfile().then(toPayload),
    ...options,
  });
};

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
      queryClient.invalidateQueries({ queryKey: FOR_YOU_KEY });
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

export const useUploadDocument = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ file, type }) => {
      const formData = new FormData();
      formData.append('type', type);
      formData.append('file', file);

      return documentService.upload(formData);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['documents'] });
      queryClient.invalidateQueries({ queryKey: RECOMMEND_KEY });
      toast.success('Đã tải tệp lên');
    },
    onError: (error) => {
      toast.error(error.message || 'Tải tệp thất bại');
    },
  });
};

export const useDeleteDocument = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (id) => documentService.remove(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['documents'] });
      queryClient.invalidateQueries({ queryKey: RECOMMEND_KEY });
      toast.success('Xóa document thành công');
    },
    onError: (error) => {
      toast.error(error.message || 'Xóa thất bại');
    },
  });
};
