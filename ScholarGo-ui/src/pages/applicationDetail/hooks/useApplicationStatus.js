import { useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';

import { useDeleteApplication } from '~/hooks/useApplication';
import { STATUS_META } from '~/utils/application';
import { ROUTES } from '~/utils/routes';
import { FINAL_STATUSES } from '~/pages/applicationDetail/constants';

// Đổi trạng thái và xóa đơn; bước không hoàn tác được thì hỏi lại
export function useApplicationStatus(id, updateApp) {
  const navigate = useNavigate();
  const deleteApp = useDeleteApplication();

  const changeStatus = (status) => {
    const label = STATUS_META[status]?.label ?? status;
    if (FINAL_STATUSES.includes(status) && !window.confirm(`Chuyển đơn sang "${label}"? Không thể hoàn tác.`)) return;
    updateApp.mutate({ id, status }, { onSuccess: () => toast.success(`Đã cập nhật: ${label}`) });
  };

  const removeApplication = () => {
    if (!window.confirm('Xóa đơn ứng tuyển này?')) return;
    deleteApp.mutate(id, { onSuccess: () => navigate(ROUTES.applications) });
  };

  return { changeStatus, removeApplication, isDeleting: deleteApp.isPending };
}
