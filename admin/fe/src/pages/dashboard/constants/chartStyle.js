import { color } from '~/utils/palette';

// Đỏ = số liệu chính, mực = bảng xếp hạng, xám = phần nền để so. Đọc lúc vẽ vì màu nằm trong biến CSS
export const getChartColors = () => ({
  main: color('primary'),
  ink: color('neutral', { mix: 85 }),
  soft: color('neutral', { mix: 52 }),
  grid: color('neutral', { mix: 10 }),
  text: color('neutral', { mix: 65 }),
});

export const TICK_SIZE = 12;
export const CHART_MARGIN = { top: 8, right: 12, bottom: 0, left: 0 };
