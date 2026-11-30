import type { Chart } from '../chart.ts';
import { monthlySteps } from '../monthly-steps.ts';

export default {
  id: 'monthly-steps',
  title: 'Mean daily steps by month',
  description: 'Calendar-month means over recorded days. Partial months compare with the same dates of the prior month.',
  group: 'Patterns',
  alsoIn: ['Activity'],
  order: 190,
  fetch: ['activity'],
  lookback: 62,
  transform(data, query) {
    const months = monthlySteps(data, query);
    const rows = months.map(row => ({
      label: row.month, values: [row.avg, row.priorAvg, row.change, row.count],
    }));
    return { unit: 'steps/day', names: ['Mean daily steps', 'Prior comparable mean', 'MoM (%)', 'Recorded days'],
      hiddenColumns: [2, 3], rows, zero: true, coverage: [],
      missing: rows.some(row => row.values[0] !== null) ? [] : ['Daily steps'] };
  },
} satisfies Chart;
