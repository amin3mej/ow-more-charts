import { daily, type Chart } from '../chart.ts';
import { renderLine } from '../render.ts';

export default {
  id: 'body-fat',
  title: 'Body fat',
  description: 'Daily body fat percentage from compatible scales or devices.',
  group: 'Body',
  order: 140,
  fetch: ['body'],
  transform(data, query) {
    const records = data.body.filter(row => row.type === 'body_fat_percentage')
      .map(row => ({ date: new Date(row.timestamp).toISOString().slice(0, 10), value: row.value }));
    return daily(records, query, [{ label: 'Body fat', read: row => row.value }], '%');
  },
  render: renderLine,
} satisfies Chart;
