import { PlayIcon } from '@heroicons/react/20/solid';

import { Button } from '~/components/ui/button';
import { RUN_ALL_JOB, RUN_JOBS } from '~/pages/notifications/constants';
import { useRunJob } from '~/pages/notifications/hooks/useRunJob';

// Bản demo để trình bày: tạo thông báo + mail cho riêng admin đang bấm, không phải chờ đúng giờ. Mỗi lần bấm ghi vào Nhật ký
export default function RunJobPanel() {
  const { mutate, isPending, variables } = useRunJob();

  return (
    <section aria-labelledby="runJobTitle" className="mb-6 rounded-tile border border-line bg-surface p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 id="runJobTitle" className="text-base font-semibold text-heading">Chạy ngay (demo)</h2>
          <p className="mt-1 text-sm text-fg-muted">Chỉ cho tài khoản của bạn: chọn ngẫu nhiên học bổng thật, hiện ở chuông và gửi mail. Sinh viên khác không nhận gì.</p>
        </div>
        <Button disabled={isPending} onClick={() => mutate(RUN_ALL_JOB)}>
          <PlayIcon aria-hidden="true" />
          {isPending && variables === RUN_ALL_JOB ? 'Đang chạy cả 3…' : 'Chạy cả 3'}
        </Button>
      </div>
      <ul className="mt-4 grid gap-3 md:grid-cols-3">
        {RUN_JOBS.map(({ job, label, schedule, hint }) => {
          const isRunning = isPending && variables === job;
          return (
            <li key={job} className="flex flex-col gap-3 rounded-inner border border-line p-4">
              <div className="min-w-0">
                <p className="font-semibold text-heading">{label}</p>
                <p className="mt-1 text-sm text-fg-muted">{hint}</p>
                <p className="mt-1 text-xs text-fg-muted">{schedule}</p>
              </div>
              <Button variant="outline" size="sm" className="self-start" disabled={isPending} onClick={() => mutate(job)}>
                <PlayIcon aria-hidden="true" />
                {isRunning ? 'Đang chạy…' : 'Chạy ngay'}
              </Button>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
