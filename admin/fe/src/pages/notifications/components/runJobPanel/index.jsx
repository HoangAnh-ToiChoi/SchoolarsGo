import { PaperAirplaneIcon, PlayIcon } from '@heroicons/react/20/solid';

import SlowLoading from '~/components/slowLoading';
import { Button } from '~/components/ui/button';
import { useSlowLoading } from '~/hooks/useSlowLoading';
import { FLUSH_OUTBOX_JOB, RUN_ALL_JOB, RUN_JOBS } from '~/pages/notifications/constants';
import { useRunJob } from '~/pages/notifications/hooks/useRunJob';
import { AUTH_SLOW_MS } from '~/utils/constants';

// Mô phỏng để trình bày: chạy đúng code thật cho riêng admin đang bấm, không bốc ngẫu nhiên. Mỗi lần bấm ghi vào Nhật ký
export default function RunJobPanel() {
  const { mutate, isPending, variables } = useRunJob();
  const isSlow = useSlowLoading(isPending, AUTH_SLOW_MS);
  const isRunning = (job) => isPending && variables === job;
  const runningText = (job, idle, busy) => (isRunning(job) ? busy : idle);

  return (
    <section aria-labelledby="runJobTitle" className="mb-6 rounded-tile border border-line bg-surface p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 id="runJobTitle" className="text-block-title text-heading">Mô phỏng</h2>
          <p className="mt-1 text-ui text-fg-muted">Chạy code thật cho riêng tài khoản của bạn, theo kênh bạn chọn ở web sinh viên. Mỗi nút ra một mail có nhãn [Test]; không có học bổng phù hợp thì hai nút đầu bốc ngẫu nhiên 5 cái, nút mời quay lại không gửi. Sinh viên khác không nhận gì.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" loading={isRunning(FLUSH_OUTBOX_JOB)} disabled={isPending} onClick={() => mutate(FLUSH_OUTBOX_JOB)}>
            {!isRunning(FLUSH_OUTBOX_JOB) && <PaperAirplaneIcon aria-hidden="true" />}
            {runningText(FLUSH_OUTBOX_JOB, 'Gửi hàng đợi mail', 'Đang gửi…')}
          </Button>
          <Button loading={isRunning(RUN_ALL_JOB)} disabled={isPending} onClick={() => mutate(RUN_ALL_JOB)}>
            {!isRunning(RUN_ALL_JOB) && <PlayIcon aria-hidden="true" />}
            {runningText(RUN_ALL_JOB, 'Mô phỏng cả 3', 'Đang chạy cả 3…')}
          </Button>
        </div>
      </div>

      {isSlow && (
        <div className="mt-4">
          <SlowLoading message="Đang chạy mô phỏng trên máy chủ, vui lòng đợi thêm chút…" />
        </div>
      )}

      <ul className="mt-4 grid gap-3 md:grid-cols-3">
        {RUN_JOBS.map(({ job, label, schedule, hint }) => (
          <li key={job} className="flex flex-col gap-3 rounded-inner border border-line p-4">
            <div className="min-w-0">
              <p className="font-semibold text-heading">{label}</p>
              <p className="mt-1 text-ui text-fg-muted">{hint}</p>
              <p className="mt-1 text-label text-fg-muted">{schedule}</p>
            </div>
            <Button variant="outline" size="sm" className="mt-auto self-start" loading={isRunning(job)} disabled={isPending} onClick={() => mutate(job)}>
              {!isRunning(job) && <PlayIcon aria-hidden="true" />}
              {runningText(job, 'Chạy', 'Đang chạy…')}
            </Button>
          </li>
        ))}
      </ul>
    </section>
  );
}
