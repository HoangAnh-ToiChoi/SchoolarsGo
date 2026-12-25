import { ArrowDownTrayIcon } from '@heroicons/react/20/solid';

import ConfirmDialog from '~/components/confirmDialog';
import { Button } from '~/components/ui/button';
import { useConfirm } from '~/hooks/useConfirm';
import { RUN_CONFIRM } from '~/pages/ingestion/constants';
import { useIngestionRun } from '~/pages/ingestion/hooks/useIngestionRun';

// Hỏi lại trước khi chạy: khác nút demo ở trang Thông báo, lượt này ghi học bổng thật và báo cho sinh viên thật
export default function RunIngestionButton() {
  const { run, isBusy } = useIngestionRun();
  const { ask, dialogProps } = useConfirm();

  return (
    <>
      <Button disabled={isBusy} aria-busy={isBusy} onClick={() => ask({ ...RUN_CONFIRM, onConfirm: () => run() })}>
        <ArrowDownTrayIcon aria-hidden="true" />
        {isBusy ? 'Đang kéo…' : 'Kéo học bổng ngay'}
      </Button>
      <ConfirmDialog {...dialogProps} />
    </>
  );
}
