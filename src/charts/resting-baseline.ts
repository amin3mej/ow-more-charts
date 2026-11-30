import { dayCoverage, number, windowCoverage, windowValues, type Chart, type Plot } from '../chart.ts';
import { dates, shift } from '../data.ts';
import { baseline, settings } from '../training.ts';

export default {
  id: 'resting-baseline', title: 'Resting HR vs personal baseline',
  description: 'Daily resting HR compared with the mean of the preceding 28 days.',
  group: 'Recovery', personal: true, half: true, order: 305, fetch: ['recovery'], lookback: 28,
  transform(data, query) {
    const rise = settings(query).restingHrRiseBpm;
    const values = new Map(data.recovery.map(row => [row.date, number(row.resting_heart_rate_bpm)]));
    const rows = dates(query).map(label => {
      const value = values.get(label) ?? null;
      const ref = baseline(windowValues(values, shift(label, -1), 28));
      const threshold = ref ? ref.avg + rise : null;
      return { label, values: [value, ref?.avg ?? null, threshold, value === null || threshold === null ? null : Number(value >= threshold)] };
    });
    const last = rows.filter(row => row.values[0] !== null).at(-1);
    const status: Plot['status'] = !last || last.values[3] === null ? { tone: 'neutral', text: 'Needs resting HR and at least seven prior readings' }
      : last.values[3] === 1 ? { tone: 'red', text: 'Latest resting HR reached the rise threshold' }
      : { tone: 'green', text: 'Latest resting HR was below the rise threshold' };
    const coverage = [dayCoverage('Resting HR', dates(query), values)];
    if (last) coverage.push(windowCoverage('Latest reading’s baseline', values, shift(last.label, -1), 28));
    return { unit: 'bpm', coverage, names: ['Resting HR', '28-day mean', 'Rise threshold', 'Flag (1=yes)'],
      hiddenColumns: [3], rows, status, missing: last ? [] : ['Daily resting heart rate'] };
  },
} satisfies Chart;
