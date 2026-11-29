import { dailyBody, type Chart } from '../chart.ts';

export default {
  id: 'vo2-max',
  title: 'VO₂ max',
  description: 'Daily estimated aerobic capacity recorded by your source.',
  group: 'Body',
  personal: true,
  packOrder: 312.5,
  showStats: true,
  order: 150,
  fetch: ['body'],
  transform: (data, query) => dailyBody(data, query, 'vo2_max', 'VO₂ max', 'mL/kg/min'),
} satisfies Chart;
