import { dailyBody, type Chart } from '../chart.ts';
import { renderLine } from '../render.ts';

export default {
  id: 'respiratory-rate',
  title: 'Respiratory rate',
  description: 'Daily respiratory-rate readings from your source.',
  group: 'Body',
  showStats: true,
  order: 165,
  fetch: ['body'],
  transform: (data, query) => dailyBody(data, query, 'respiratory_rate', 'Respiratory rate', 'breaths/min'),
  render: renderLine,
} satisfies Chart;
