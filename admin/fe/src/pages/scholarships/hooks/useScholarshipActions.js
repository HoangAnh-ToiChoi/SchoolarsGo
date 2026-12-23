import { useState } from 'react';

import { useAdminMutation } from '~/hooks/useAdminMutation';
import { useConfirm } from '~/hooks/useConfirm';
import adminService from '~/services/admin.service';

const INVALIDATE = ['scholarships'];

// Thêm / sửa (qua hộp thoại), đặt nổi bật, xóa học bổng
export function useScholarshipActions() {
  const [modal, setModal] = useState(null);
  const { ask, dialogProps } = useConfirm();
  const create = useAdminMutation((data) => adminService.createScholarship(data), { invalidate: INVALIDATE, success: 'Đã thêm học bổng' });
  const update = useAdminMutation(({ id, ...data }) => adminService.updateScholarship(id, data), { invalidate: INVALIDATE, success: 'Đã cập nhật học bổng' });
  const feature = useAdminMutation(({ id, isFeatured }) => adminService.toggleFeatured(id, isFeatured), { invalidate: INVALIDATE, success: 'Đã cập nhật nổi bật' });
  const remove = useAdminMutation((id) => adminService.deleteScholarship(id), { invalidate: INVALIDATE, success: 'Đã xóa học bổng' });

  const closeModal = () => setModal(null);
  const save = (payload) => {
    const mutation = payload.id ? update : create;
    mutation.mutate(payload, { onSuccess: closeModal });
  };
  const askRemove = (scholarship) => ask({
    title: 'Xóa học bổng',
    description: `"${scholarship.title}" sẽ biến mất khỏi web sinh viên. Đơn đã theo dõi học bổng này vẫn còn.`,
    confirmLabel: 'Xóa',
    variant: 'destructive',
    onConfirm: () => remove.mutate(scholarship.id),
  });

  return {
    modal,
    openCreate: () => setModal({ mode: 'create' }),
    openEdit: (scholarship) => setModal({ mode: 'edit', scholarship }),
    closeModal,
    save,
    isSaving: create.isPending || update.isPending,
    askRemove,
    toggleFeatured: (scholarship) => feature.mutate({ id: scholarship.id, isFeatured: !scholarship.is_featured }),
    isPending: feature.isPending || remove.isPending,
    dialogProps,
  };
}
