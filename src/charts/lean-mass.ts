import { dailyBody, type Chart } from '../chart.ts';

export default {
  id: 'lean-mass',
  title: 'Lean body mass',
  description: 'Lean body mass in kilograms when reported by your source.',
  group: 'Body',
  showStats: true,
  order: 36,
  fetch: ['body'],
  transform: (data, query) => dailyBody(data, query, 'lean_body_mass', 'Lean body mass', 'kg'),
} satisfies Chart;
