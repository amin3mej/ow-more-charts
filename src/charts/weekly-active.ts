import { number, sum, type Chart } from '../chart.ts';
import { shift } from '../data.ts';
import { weeklyRows } from '../training.ts';

export default {
  id: 'weekly-active', title: 'Weekly active minutes',
  description: 'Reported activity minutes summed by Monday–Sunday week within the date range.',
  group: 'Activity', order: 314, fetch: ['activity'],
  transform(data, query) {
    const rows = weeklyRows(query, week => [sum(data.activity.filter(row => row.date >= query.from && row.date <= query.to &&
      row.date >= week && row.date <= shift(week, 6)).map(row => number(row.active_minutes)))]);
    return { unit: 'min', names: ['Active minutes'], rows,
      missing: rows.some(row => row.values[0] !== null) ? [] : ['Daily active minutes'] };
  },
} satisfies Chart;
