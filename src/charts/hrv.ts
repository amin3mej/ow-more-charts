import { daily, mean, windowValues, type Chart } from '../chart.ts';
import { shift } from '../data.ts';
import { renderLine } from '../render.ts';

export default {
  id: 'hrv',
  title: 'Heart rate variability',
  description: 'Daily RMSSD with your trailing 28-day baseline band.',
  group: 'Recovery',
  order: 50,
  fetch: ['recovery'],
  lookback: 28,
  transform(data, query) {
    const plot = daily(data.recovery, query, [{ label: 'HRV (RMSSD)', read: row => row.avg_hrv_rmssd_ms }], 'ms');
    const readings = new Map(data.recovery.map(row => [row.date, row.avg_hrv_rmssd_ms ?? null]));
    plot.names.push('Baseline low', 'Baseline high');
    plot.band = [1, 2];
    for (const row of plot.rows) {
      const samples = windowValues(readings, shift(row.label, -1), 28).filter(value => value !== null);
      const center = mean(samples);
      if (samples.length < 7 || center === null) {
        row.values.push(null, null);
        continue;
      }
      const deviation = Math.sqrt(samples.reduce((total, value) => total + (value - center) ** 2, 0) / samples.length);
      row.values.push(Math.max(0, center - deviation), center + deviation);
    }
    return plot;
  },
  render: renderLine,
} satisfies Chart;
