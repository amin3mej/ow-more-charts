import { mean, number, type Chart } from '../chart.ts';
import { dates } from '../data.ts';
import { renderBars } from '../render.ts';

export default {
  id: 'monthly-steps',
  title: 'Steps by month',
  description: 'Average daily steps in each month. Unrecorded days are excluded.',
  group: 'Patterns',
  order: 190,
  fetch: ['activity'],
  transform(data, query) {
    const months = new Map<string, (number | null)[]>();
    for (const date of dates(query)) {
      const month = date.slice(0, 7);
      if (!months.has(month)) months.set(month, []);
    }
    for (const row of data.activity) {
      if (row.date >= query.from && row.date <= query.to) months.get(row.date.slice(0, 7))?.push(number(row.steps));
    }
    const rows = [...months].map(([label, values]) => ({ label, values: [mean(values)] }));
    return { unit: 'steps/day', names: ['Average steps'], rows, zero: true,
      missing: rows.every(row => row.values[0] === null) ? ['Daily steps'] : [] };
  },
  render: renderBars,
} satisfies Chart;
