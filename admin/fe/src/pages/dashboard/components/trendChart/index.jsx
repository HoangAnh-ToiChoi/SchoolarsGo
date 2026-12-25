import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';

import ChartTooltip from '~/pages/dashboard/components/chartTooltip';
import { CHART_MARGIN, TICK_SIZE, getChartColors } from '~/pages/dashboard/constants';

// Một đường theo thời gian (người dùng mới, lượt xem)
export default function TrendChart({ rows, name, labelPrefix }) {
  const colors = getChartColors();
  const tick = { fontSize: TICK_SIZE, fill: colors.text };

  return (
    <ResponsiveContainer width="100%" height="100%">
      <AreaChart data={rows} margin={CHART_MARGIN} accessibilityLayer={false}>
        <CartesianGrid vertical={false} stroke={colors.grid} />
        <XAxis dataKey="label" tick={tick} tickLine={false} axisLine={false} minTickGap={24} />
        <YAxis tick={tick} tickLine={false} axisLine={false} allowDecimals={false} width={36} />
        <Tooltip content={<ChartTooltip labelPrefix={labelPrefix} />} cursor={{ stroke: colors.soft }} />
        <Area type="monotone" dataKey="value" name={name} stroke={colors.main} strokeWidth={2} fill={colors.main} fillOpacity={0.08} activeDot={{ r: 5 }} isAnimationActive={false} />
      </AreaChart>
    </ResponsiveContainer>
  );
}
