import { dailyBody, type Chart } from '../chart.ts';
import { renderLine } from '../render.ts';

export default {
  id: 'hrv-sdnn',
  title: 'Heart rate variability (SDNN)',
  description: 'Daily SDNN in milliseconds, a measure reported by Apple Health.',
  group: 'Recovery',
  alsoIn: ['Body'],
  showStats: true,
  order: 155,
  fetch: ['body'],
  transform: (data, query) => dailyBody(data, query, 'heart_rate_variability_sdnn', 'Heart rate variability (SDNN)', 'ms'),
  render: renderLine,
} satisfies Chart;
