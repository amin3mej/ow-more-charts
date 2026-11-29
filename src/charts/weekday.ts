import { mean, number, type Chart } from '../chart.ts';
import { renderBars } from '../render.ts';

export default {
  id: 'weekday',
  title: 'Steps by weekday',
  description: 'Average steps on each weekday, calculated from days with a recorded count.',
  group: 'Patterns',
  order: 180,
  fetch: ['activity'],
  transform(data, query) {
    const inRange = data.activity.filter(row => row.date >= query.from && row.date <= query.to);
    const rows = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((label, index) => ({
      label, values: [mean(inRange.filter(row => new Date(row.date).getUTCDay() === (index + 1) % 7)
        .map(row => number(row.steps)))],
    }));
    return { unit: 'steps', names: ['Average steps'], rows, categorical: true, zero: true,
      missing: rows.every(row => row.values[0] === null) ? ['Daily steps'] : [] };
  },
  render: renderBars,
} satisfies Chart;
