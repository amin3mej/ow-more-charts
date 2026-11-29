import { daily, type Chart } from '../chart.ts';
import { renderLine } from '../render.ts';

export default {
  id: 'weight',
  title: 'Body weight',
  description: 'Daily weight readings in kilograms.',
  group: 'Body',
  order: 130,
  fetch: ['body'],
  transform(data, query) {
    const records = data.body.filter(row => row.type === 'weight')
      .map(row => ({ date: new Date(row.timestamp).toISOString().slice(0, 10), value: row.value }));
    return daily(records, query, [{ label: 'Body weight', read: row => row.value }], 'kg');
  },
  render: renderLine,
} satisfies Chart;
