import { dayCoverage, windowCoverage, windowValues, type Chart } from '../chart.ts';
import { dates, sleepClockHours } from '../data.ts';

export default {
  id: 'bedtime-variability', title: 'Bedtime variability',
  description: 'Seven-night circular standard deviation of local bedtime, in minutes.',
  group: 'Sleep', order: 313, fetch: ['sleep'], lookback: 6,
  transform(data, query) {
    const clocks = new Map(data.sleep.map(row => [row.date, sleepClockHours(row, query.zone)[0]]));
    const rows = dates(query).map(label => {
      const angles = windowValues(clocks, label, 7).filter(value => value !== null).map(hour => hour * Math.PI / 12);
      const resultant = angles.length >= 3 ? Math.hypot(
        angles.reduce((total, angle) => total + Math.cos(angle), 0),
        angles.reduce((total, angle) => total + Math.sin(angle), 0),
      ) / angles.length : 0;
      return { label, values: [resultant > 1e-12 ? Math.sqrt(-2 * Math.log((resultant > 1 - 1e-12 ? 1 : resultant))) * 720 / Math.PI : null] };
    });
    const coverage = [dayCoverage('Recorded bedtimes', dates(query), clocks)];
    if (rows.length) coverage.push(windowCoverage('Latest 7-night window', clocks, query.to, 7, false));
    return { unit: 'min', coverage, names: ['Bedtime SD'], rows, missing: rows.some(row => row.values[0] !== null) ? [] :
      ['At least three bedtimes per seven-night window'] };
  },
} satisfies Chart;
