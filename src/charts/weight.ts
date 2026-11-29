import { dailyBody, type Chart } from '../chart.ts';

export default {
  id: 'weight',
  title: 'Body weight',
  description: 'Daily weight in kilograms. Blank dates have no reading.',
  group: 'Body',
  showStats: true,
  order: 34,
  fetch: ['body'],
  transform: (data, query) => dailyBody(data, query, 'weight', 'Body weight', 'kg'),
} satisfies Chart;
