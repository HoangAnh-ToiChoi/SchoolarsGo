import { Bar, BarChart, LabelList, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';

import ChartTooltip from '~/pages/dashboard/components/chartTooltip';
import { TICK_SIZE, getChartColors } from '~/pages/dashboard/constants';

const MARGIN = { top: 0, right: 36, bottom: 0, left: 0 };

// Cột ngang có số ở đầu cột (đơn theo trạng thái, học bổng theo quốc gia)
export default function RankChart({ rows, name }) {
  const colors = getChartColors();
  const tick = { fontSize: TICK_SIZE, fill: colors.text };

  return (
    <ResponsiveContainer width="100%" height="100%">
      <BarChart data={rows} layout="vertical" margin={MARGIN} barCategoryGap="28%" accessibilityLayer={false}>
        <XAxis type="number" hide />
        <YAxis type="category" dataKey="label" tick={tick} tickLine={false} axisLine={false} width={84} interval={0} />
        <Tooltip content={<ChartTooltip />} cursor={{ fill: colors.grid, fillOpacity: 0.4 }} />
        <Bar dataKey="value" name={name} fill={colors.ink} radius={[0, 4, 4, 0]} isAnimationActive={false}>
          <LabelList dataKey="value" position="right" fontSize={TICK_SIZE} fill={colors.ink} />
        </Bar>
      </BarChart>
    </ResponsiveContainer>
  );
}
