import type { Chart } from '../chart.ts';
import { overnight } from '../overnight.ts';
import { settings } from '../training.ts';

export default {
  id: 'overnight-oxygen', title: 'Overnight blood oxygen',
  description: 'Sleep-summary SpO₂ and deviations from your own recent baseline.',
  group: 'Sleep', order: 317, fetch: ['sleep'], lookback: 28,
  transform: (data, query) => overnight(data, query, 'avg_spo2_percent', 'Overnight SpO₂', '%', -settings(query).oxygenDropPoints),
} satisfies Chart;
