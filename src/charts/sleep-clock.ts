import { daily, type Chart } from '../chart.ts';
import { sleepClockHours } from '../data.ts';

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
      ...daily(data.sleep.map(row => {
        const [bed, wake] = sleepClockHours(row, query.zone);
        return { date: row.date, bed: overnightHour(bed), wake: overnightHour(wake) };
      }), query, [
        { label: 'Bedtime', read: row => row.bed },
        { label: 'Wake time', read: row => row.wake },
      ], 'local time'),
      pointColumns: [0, 1],
      clock: true,
    };
  },
} satisfies Chart;
