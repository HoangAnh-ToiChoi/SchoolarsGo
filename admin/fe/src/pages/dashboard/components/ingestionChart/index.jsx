import { Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';

import ChartTooltip from '~/pages/dashboard/components/chartTooltip';
import { CHART_MARGIN, TICK_SIZE, getChartColors } from '~/pages/dashboard/constants';

const LEGEND_STYLE = { fontSize: TICK_SIZE, paddingBottom: 8 };
const renderLegendText = (text) => <span className="text-fg-secondary">{text}</span>;

export default function IngestionChart({ rows, series }) {
  const colors = getChartColors();
  const tick = { fontSize: TICK_SIZE, fill: colors.text };
  const [inserted, updated] = series;

  return (
    <ResponsiveContainer width="100%" height="100%">
      <BarChart data={rows} margin={CHART_MARGIN} barCategoryGap="35%" accessibilityLayer={false}>
        <CartesianGrid vertical={false} stroke={colors.grid} />
        <XAxis dataKey="label" tick={tick} tickLine={false} axisLine={false} />
        <YAxis tick={tick} tickLine={false} axisLine={false} allowDecimals={false} width={36} />
        <Tooltip content={<ChartTooltip labelPrefix="Tuần từ " />} cursor={{ fill: colors.grid, fillOpacity: 0.4 }} />
        <Legend verticalAlign="top" align="left" iconType="circle" iconSize={8} wrapperStyle={LEGEND_STYLE} formatter={renderLegendText} />
        <Bar dataKey={inserted.key} name={inserted.name} stackId="run" fill={colors.main} stroke="white" isAnimationActive={false} />
        <Bar dataKey={updated.key} name={updated.name} stackId="run" fill={colors.soft} stroke="white" radius={[4, 4, 0, 0]} isAnimationActive={false} />
      </BarChart>
    </ResponsiveContainer>
  );
}
