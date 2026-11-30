import { dayCoverage, readingsByDay, type Chart } from '../chart.ts';
import { dates } from '../data.ts';

export default {
  id: 'step-extremes', title: 'Best and worst step days',
  description: 'Up to five highest and five lowest recorded counts. Ties use calendar order.',
  group: 'Patterns', order: 182, fetch: ['activity'],
  transform(data, query) {
    const days = dates(query);
    const values = readingsByDay(data.activity, row => row.steps);
    const observed = days.flatMap(day => {
      const value = values.get(day);
      return value == null ? [] : [{ day, value }];
    });
    const lowest = [...observed].sort((a, b) => a.value - b.value).slice(0, 5);
    const highest = [...observed].sort((a, b) => b.value - a.value).slice(0, 5);
    const rows = [...highest.map(row => ({ ...row, rank: 'Highest' })), ...lowest.map(row => ({ ...row, rank: 'Lowest' }))];
    return { unit: 'steps', names: ['Steps'], rows: rows.map(row => ({
      label: row.rank + ' · ' + row.day, values: [row.value],
    })), missing: rows.length ? [] : ['Daily steps'], coverage: [dayCoverage('Steps', days, values)],
    table: { columns: ['Group', 'Date', 'Steps'], rows: rows.map(row => [row.rank, row.day, row.value.toLocaleString()]) } };
  },
} satisfies Chart;
