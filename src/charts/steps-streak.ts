import { number, type Chart } from '../chart.ts';
import { dates } from '../data.ts';
import { renderLine } from '../render.ts';

const goal = 8000;

export default {
  id: 'steps-streak',
  title: 'Step goal streak',
  description: 'Consecutive days with at least 8,000 recorded steps in the selected period.',
  group: 'Patterns',
  order: 220,
  fetch: ['activity'],
  transform(data, query) {
    const steps = new Map(data.activity.map(row => [row.date, number(row.steps)]));
    let streak = 0;
    const rows = dates(query).map(label => {
      const value = steps.get(label);
      streak = value != null && value >= goal ? streak + 1 : 0;
      return { label, values: [value == null ? null : streak] };
    });
    return { unit: 'days', names: ['Streak'], rows, zero: true,
      missing: rows.every(row => row.values[0] === null) ? ['Daily steps'] : [] };
  },
  render: renderLine,
} satisfies Chart;
