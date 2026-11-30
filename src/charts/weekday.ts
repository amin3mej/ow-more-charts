import { groupedDaily, mean, readingsByDay, type Chart } from '../chart.ts';

export default {
  id: 'weekday',
  title: 'Steps by weekday',
  description: 'Average steps on each weekday, calculated from days with a recorded count.',
  group: 'Patterns',
  order: 180,
  fetch: ['activity'],
  transform(data, query) {
    const weekdays = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
    const plot = groupedDaily(readingsByDay(data.activity, row => row.steps), query,
      day => weekdays[new Date(day).getUTCDay()], 'Average steps', 'steps', mean);
    const rows = [...weekdays.slice(1), weekdays[0]].map(label =>
      plot.rows.find(row => row.label === label) ?? { label, values: [null] });
    return { ...plot, rows, categorical: true, zero: true };
  },
} satisfies Chart;
