import { useMutation, useQueryClient } from '@tanstack/react-query';
import toast from 'react-hot-toast';

import { CV_READ_KEYS } from '~/hooks/useProfile';
import { toPayload } from '~/utils/apiPayload';
import { CV_ALLOWED_EXTENSIONS } from '~/utils/constants';
import { documentService } from '~/services/document.service';
import { profileService } from '~/services/profile.service';
import { canAttachUnreadCv } from '~/pages/applicationDetail/helpers';

function toFormData(file, fields = {}) {
  const formData = new FormData();
  // Backend cần "type" đứng trước "file" để kiểm đuôi file
  Object.entries(fields).forEach(([key, value]) => formData.append(key, value));
  formData.append('file', file);
  return formData;
}

// Trả null khi AI không đọc được mà vẫn cho gắn; file không phải CV thì ném lỗi ra ngoài
async function readCv(file) {
  const isReadable = CV_ALLOWED_EXTENSIONS.some((ext) => file.name.toLowerCase().endsWith(ext));
  if (!isReadable) return null;

  try {
    return toPayload(await profileService.parseCv(toFormData(file)));
  } catch (error) {
    if (canAttachUnreadCv(error)) return null;
    throw error;
  }
}

async function uploadCv(file) {
  const read = await readCv(file);
  if (read?.document) return { document: read.document, isRead: true };

  const document = toPayload(await documentService.upload(toFormData(file, { type: 'cv' })));
  return { document, isRead: Boolean(read) };
}

// Tải CV ngay tại đơn: đọc như "Điền nhanh từ CV" ở hồ sơ (chặn file không phải CV, điền hồ sơ) rồi trả tài liệu để gắn
export function useUploadCv() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: uploadCv,
    async onSuccess({ isRead }) {
      CV_READ_KEYS.forEach((queryKey) => queryClient.invalidateQueries({ queryKey }));
      // Chờ danh sách tài liệu có file mới rồi mới gắn, không thì dòng CV đã tick mà vẫn hiện nút "Tải tệp"
      await queryClient.invalidateQueries({ queryKey: ['documents'] }, { cancelRefetch: false });
      if (isRead) toast.success('Đã gắn CV và cập nhật hồ sơ từ CV');
      else toast('Đã gắn CV. Chưa đọc được CV để điền hồ sơ.');
    },
    onError: (error) => toast.error(error.message || 'Tải CV thất bại'),
  });
}
