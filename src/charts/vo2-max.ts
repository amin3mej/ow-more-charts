import { dailyBody, type Chart } from '../chart.ts';
import { renderLine } from '../render.ts';

export default {
  id: 'vo2-max',
  title: 'VO₂ max',
  description: 'Daily estimated aerobic capacity recorded by your source.',
  group: 'Body',
  showStats: true,
  order: 150,
  fetch: ['body'],
  transform: (data, query) => dailyBody(data, query, 'vo2_max', 'VO₂ max', 'mL/kg/min'),
  render: renderLine,
} satisfies Chart;
