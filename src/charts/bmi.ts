import { dailyBody, type Chart } from '../chart.ts';

export default {
  id: 'bmi',
  title: 'Body mass index',
  description: 'BMI readings recorded by the source.',
  group: 'Body',
  showStats: true,
  order: 37,
  fetch: ['body'],
  transform: (data, query) => dailyBody(data, query, 'body_mass_index', 'Body mass index', 'kg/m²'),
} satisfies Chart;
