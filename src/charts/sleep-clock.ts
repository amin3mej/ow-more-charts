import { daily, type Chart } from '../chart.ts';
import { clockHour } from '../data.ts';
import { renderLine } from '../render.ts';

export default {
  id: 'sleep-clock',
  title: 'Bedtime and wake time',
  description: 'Local clock times across midnight. Uses recorded offsets when available.',
  group: 'Sleep',
  order: 80,
  fetch: ['sleep'],
  transform(data, query) {
    const overnightHour = (hour: number | null) => hour !== null && hour < 18 ? hour + 24 : hour;
    return {
      ...daily(data.sleep, query, [
        { label: 'Bedtime', read: row => overnightHour(clockHour(row.start_time, row.zone_offset, query.zone)) },
        { label: 'Wake time', read: row => overnightHour(clockHour(row.end_time, row.zone_offset, query.zone)) },
      ], 'local time'),
      clock: true,
    };
  },
  render: renderLine,
} satisfies Chart;
