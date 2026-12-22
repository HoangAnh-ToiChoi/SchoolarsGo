import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Cell,
} from 'recharts';

import ChartPanel from '~/pages/admin/dashboard/components/chartPanel';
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
