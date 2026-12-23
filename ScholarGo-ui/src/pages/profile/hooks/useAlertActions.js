import { useDeleteAlert, useToggleAlert } from '~/hooks/useAlerts';
import { summarizeFilters } from '~/utils/scholarshipFilter';

// Bật / tắt và xóa (có hỏi lại) một theo dõi học bổng
export function useAlertActions(alert) {
  const toggle = useToggleAlert();
  const remove = useDeleteAlert();

  const summary = summarizeFilters(alert.filters);

  const confirmRemove = () => {
    if (!window.confirm(`Xóa theo dõi "${summary}"?`)) return;
    remove.mutate(alert.id);
  };

  return {
    summary,
    toggleEnabled: () => toggle.mutate({ id: alert.id, enabled: !alert.enabled }),
    confirmRemove,
    isPending: toggle.isPending || remove.isPending,
  };
}
