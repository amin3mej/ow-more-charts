import { daily, type Chart } from '../chart.ts';
import { renderLine } from '../render.ts';

export default {
  id: 'breathing',
  title: 'Sleeping respiratory rate',
  description: 'Average breaths per minute recorded during sleep.',
  group: 'Recovery',
  order: 170,
  fetch: ['sleep'],
  transform: (data, query) => daily(data.sleep, query, [
    { label: 'Respiratory rate', read: row => row.avg_respiratory_rate },
  ], 'breaths/min'),
  render: renderLine,
} satisfies Chart;
