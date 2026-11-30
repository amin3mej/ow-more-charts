import { dayCoverage, number, type Chart } from '../chart.ts';
import { dates } from '../data.ts';

export default {
  id: 'sleep-hrv',
  title: 'Sleep and wake-day HRV',
  description: 'One point per matched night. Compare sleep hours with RMSSD on the wake date.',
  group: 'Patterns',
  order: 210,
  fetch: ['sleep', 'recovery'],
  transform(data, query) {
    const sleep = new Map(data.sleep.map(row => [row.date, number(row.duration_minutes)]));
    const hrv = new Map(data.recovery.map(row => [row.date, number(row.avg_hrv_rmssd_ms)]));
    const days = dates(query);
    const rows = days.flatMap(label => {
      const minutes = sleep.get(label);
      const ms = hrv.get(label);
      return minutes != null && ms != null ? [{ label, values: [minutes / 60, ms] }] : [];
    });
    const missing = [];
    if (!days.some(day => sleep.get(day) != null)) missing.push('Main sleep duration');
    if (!days.some(day => hrv.get(day) != null)) missing.push('Wake-day RMSSD');
    if (missing.length === 0 && !rows.length) missing.push('Sleep and RMSSD recorded on matching dates');
    const coverage = [dayCoverage('Matched dates', days, new Map(rows.map(row => [row.label, true])))];
    return { unit: 'ms', coverage, xUnit: 'Sleep hours', comparison: 'scatter', names: ['Sleep hours', 'HRV (RMSSD)'], rows, missing };
  },
} satisfies Chart;
