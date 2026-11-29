import { dailyBody, type Chart } from '../chart.ts';
import { renderLine } from '../render.ts';

export default {
  id: 'height',
  title: 'Height',
  description: 'Height measurements recorded in centimetres.',
  group: 'Body',
  showStats: true,
  order: 167,
  fetch: ['body'],
  transform: (data, query) => dailyBody(data, query, 'height', 'Height', 'cm'),
  render: renderLine,
} satisfies Chart;
