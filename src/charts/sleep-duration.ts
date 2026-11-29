import { daily, number, type Chart } from '../chart.ts';
import { renderBars } from '../render.ts';

export default {
  id: 'sleep-duration',
  title: 'Sleep duration',
  description: 'Main sleep per night, excluding naps.',
  group: 'Sleep',
  order: 60,
  fetch: ['sleep'],
  transform: (data, query) => {
    const plot = daily(data.sleep, query, [
    { label: 'Main sleep', read: row => row.duration_minutes },
  ], 'h');
    for (const row of plot.rows) {
      const value = number(row.values[0]);
      row.values[0] = value === null ? null : value / 60;
    }
    return plot;
  },
  render: renderBars,
} satisfies Chart;
