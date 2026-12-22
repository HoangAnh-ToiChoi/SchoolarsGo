import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Cell,
} from 'recharts';
import { ExclamationCircleIcon, SignalSlashIcon } from '@heroicons/react/24/outline';

import { Button } from '~/components/ui/button';
import { Skeleton } from '~/components/ui/skeleton';
import { color } from '~/utils/palette';

const getStatusColors = () => ({
  draft: color('neutral', { mix: 55 }),
  submitted: color('neutral'),
  under_review: color('warning'),
  interview: color('primary'),
  accepted: color('success'),
  rejected: color('danger'),
  withdrawn: color('neutral', { mix: 35 }),
});

function ChartPanel({ title, subtitle, isLoading, isOffline, isError, onRetry, isEmpty, children }) {
  return (
    <section className="rounded-tile border border-line bg-surface p-6 shadow-tile">
      <h2 className="text-card-title text-heading">{title}</h2>
      <p className="mt-0.5 text-label text-fg-muted">{subtitle}</p>

      <div className="mt-5">
        {isLoading ? (
          <div role="status" className="flex h-56 flex-col justify-end gap-3">
            <span className="sr-only">Đang tải biểu đồ</span>
            <Skeleton className="h-44 w-full rounded-inner" />
          </div>
        ) : isOffline ? (
          <div role="status" className="flex h-56 flex-col items-center justify-center rounded-inner border border-dashed border-line text-center">
            <SignalSlashIcon className="size-7 text-fg-muted" aria-hidden="true" />
            <p className="mt-2 text-ui font-medium text-heading">Đang chờ kết nối mạng</p>
            <Button type="button" variant="outline" size="sm" onClick={onRetry} className="mt-3">Thử lại</Button>
          </div>
        ) : isError ? (
          <div role="alert" className="flex h-56 flex-col items-center justify-center rounded-inner border border-line text-center">
            <ExclamationCircleIcon className="size-7 text-urgent-fg" aria-hidden="true" />
            <p className="mt-2 text-ui font-medium text-heading">Không tải được dữ liệu biểu đồ</p>
            <Button type="button" variant="outline" size="sm" onClick={onRetry} className="mt-3">Thử lại</Button>
          </div>
        ) : isEmpty ? (
          <div className="flex h-56 items-center justify-center rounded-inner border border-dashed border-line text-ui text-fg-muted">
            Chưa có dữ liệu thống kê
          </div>
        ) : (
          children
        )}
      </div>
    </section>
  );
}

// 2 biểu đồ cột quản trị (không gradient, toàn bộ màu đọc từ color() trong utils/palette.js)
export default function AdminCharts({ regByWeek, appByStatus, isLoading, isOffline, isError, onRetry }) {
  const axisTick = { fontSize: 12, fill: color('neutral', { mix: 62 }) };
  const gridStroke = color('neutral', { mix: 12 });
  const tooltipStyle = {
    background: color('surface'),
    border: `1px solid ${color('neutral', { mix: 15 })}`,
    borderRadius: 12,
    color: color('neutral'),
    fontSize: 13,
  };
  const statusColors = getStatusColors();

  return (
    <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
      <ChartPanel
        title="Người dùng mới theo tuần"
        subtitle="Số tài khoản đăng ký mới theo từng tuần"
        isLoading={isLoading}
        isOffline={isOffline}
        isError={isError}
        onRetry={onRetry}
        isEmpty={regByWeek.length === 0}
      >
        <ResponsiveContainer width="100%" height={230}>
          <BarChart data={regByWeek} margin={{ top: 8, right: 12, bottom: 4, left: 0 }}>
            <CartesianGrid strokeDasharray="3 3" stroke={gridStroke} vertical={false} />
            <XAxis dataKey="week" tick={axisTick} tickLine={false} axisLine={false} />
            <YAxis tick={axisTick} tickLine={false} axisLine={false} allowDecimals={false} />
            <Tooltip contentStyle={tooltipStyle} />
            <Bar dataKey="count" name="Đăng ký mới" fill={color('primary')} radius={[8, 8, 0, 0]} />
          </BarChart>
        </ResponsiveContainer>
      </ChartPanel>

      <ChartPanel
        title="Đơn ứng tuyển theo trạng thái"
        subtitle="Phân bổ toàn bộ đơn ứng tuyển trong hệ thống"
        isLoading={isLoading}
        isOffline={isOffline}
        isError={isError}
        onRetry={onRetry}
        isEmpty={appByStatus.length === 0}
      >
        <ResponsiveContainer width="100%" height={230}>
          <BarChart data={appByStatus} margin={{ top: 8, right: 12, bottom: 4, left: 0 }}>
            <CartesianGrid strokeDasharray="3 3" stroke={gridStroke} vertical={false} />
            <XAxis dataKey="name" tick={axisTick} tickLine={false} axisLine={false} />
            <YAxis tick={axisTick} tickLine={false} axisLine={false} allowDecimals={false} />
            <Tooltip contentStyle={tooltipStyle} />
            <Bar dataKey="value" name="Số đơn" radius={[8, 8, 0, 0]}>
              {appByStatus.map((entry) => (
                <Cell key={entry.status} fill={statusColors[entry.status] || color('neutral', { mix: 55 })} />
              ))}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </ChartPanel>
    </div>
  );
}
