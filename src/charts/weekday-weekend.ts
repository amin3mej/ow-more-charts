import { groupedDaily, mean, readingsByDay, type Chart } from '../chart.ts';

export default {
  id: 'weekday-weekend', title: 'Weekday vs weekend steps',
  description: 'Mean steps per recorded day, grouped by the upstream calendar date.',
  group: 'Patterns', order: 181, fetch: ['activity'],
  transform(data, query) {
    const kind = (day: string) => [0, 6].includes(new Date(day).getUTCDay()) ? 'Weekend' : 'Weekday';
    const plot = groupedDaily(readingsByDay(data.activity, row => row.steps), query, kind, 'Mean steps', 'steps/day', mean);
    const rows = ['Weekday', 'Weekend'].map(label => plot.rows.find(row => row.label === label) ?? { label, values: [null] });
    return { ...plot, rows, categorical: true, zero: true };
  },
} satisfies Chart;
