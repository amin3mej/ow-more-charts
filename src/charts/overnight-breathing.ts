import type { Chart } from '../chart.ts';
import { overnight } from '../overnight.ts';
import { settings } from '../training.ts';

export default {
  id: 'overnight-breathing', title: 'Overnight breathing deviations',
  description: 'Sleep-summary respiratory rate and deviations from your own recent baseline.',
  group: 'Sleep', order: 318, fetch: ['sleep'], lookback: 28,
  transform: (data, query) => overnight(data, query, 'avg_respiratory_rate', 'Sleeping respiratory rate', 'breaths/min', settings(query).breathingRise),
} satisfies Chart;
