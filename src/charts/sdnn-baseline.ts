import { dayCoverage, mean, windowCoverage, windowValues, type Chart, type Plot } from '../chart.ts';
import { bodyDay, dates, shift } from '../data.ts';
import { baseline } from '../training.ts';

export default {
  id: 'sdnn-baseline', title: 'HRV SDNN vs personal baseline',
  description: 'Seven-day mean SDNN with a one-standard-deviation band from the preceding 28 days.',
  group: 'Recovery', personal: true, half: true, order: 306, fetch: ['body'], lookback: 34,
  transform(data, query) {
    const values = new Map(data.body.filter(row => row.type === 'heart_rate_variability_sdnn').map(row => [bodyDay(row), row.value]));
    const rows = dates(query).map(label => {
      const recent = windowValues(values, label, 7).filter(value => value !== null);
      const ref = baseline(windowValues(values, shift(label, -7), 28));
      return { label, values: [recent.length >= 3 ? mean(recent) : null, ref ? Math.max(0, ref.avg - ref.sd) : null,
        ref ? ref.avg + ref.sd : null] };
    });
    const last = rows.at(-1);
    const status: Plot['status'] = !last || last.values.some(value => value === null) ? { tone: 'neutral', text: 'Needs three recent and seven prior SDNN readings' }
      : last.values[0]! < last.values[1]! ? { tone: 'red', text: 'Recent SDNN is below the baseline band' }
      : last.values[0]! > last.values[2]! ? { tone: 'amber', text: 'Recent SDNN is above the baseline band' }
      : { tone: 'green', text: 'Recent SDNN is within the baseline band' };
    const coverage = [dayCoverage('SDNN readings', dates(query), values)];
    if (last) coverage.push(windowCoverage('Latest 7-day mean', values, last.label, 7),
      windowCoverage('Latest baseline', values, shift(last.label, -7), 28));
    return { unit: 'ms', coverage, names: ['7-day SDNN mean', 'Baseline low', 'Baseline high'],
      band: [1, 2], rows, status, missing: rows.some(row => row.values[0] !== null) ? [] : ['At least three SDNN readings in a seven-day window'] };
  },
} satisfies Chart;
