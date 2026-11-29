import { dailyBody, type Chart } from '../chart.ts';

export default {
  id: 'height',
  title: 'Height',
  description: 'Height measurements recorded in centimetres.',
  group: 'Body',
  showStats: true,
  order: 38,
  fetch: ['body'],
  transform: (data, query) => dailyBody(data, query, 'height', 'Height', 'cm'),
} satisfies Chart;
