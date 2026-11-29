import { dailyBody, type Chart } from '../chart.ts';
import { renderLine } from '../render.ts';

export default {
  id: 'bmi',
  title: 'Body mass index',
  description: 'BMI readings recorded by the source.',
  group: 'Body',
  showStats: true,
  order: 168,
  fetch: ['body'],
  transform: (data, query) => dailyBody(data, query, 'body_mass_index', 'Body mass index', 'kg/m²'),
  render: renderLine,
} satisfies Chart;
