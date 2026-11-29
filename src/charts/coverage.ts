import { number, type Chart } from '../chart.ts';
import { dates, localDay } from '../data.ts';
import { renderHeat } from '../render.ts';

export default {
  id: 'coverage',
  title: 'Data coverage calendar',
  description: 'Daily presence of activity, sleep, recovery, workout and body measurements.',
  group: 'Patterns',
  order: 230,
  wide: true,
  fetch: ['activity', 'sleep', 'recovery', 'workouts', 'body'],
  transform(data, query) {
    const hasNumber = (...values: unknown[]) => values.some(value => number(value) !== null);
    const sets = [
      new Set(data.activity.filter(row => hasNumber(row.steps, row.active_minutes, row.active_calories_kcal)).map(row => row.date)),
      new Set(data.sleep.filter(row => row.start_time || hasNumber(row.duration_minutes, row.efficiency_percent,
        row.avg_respiratory_rate, ...Object.values(row.stages ?? {}))).map(row => row.date)),
      new Set(data.recovery.filter(row => hasNumber(row.avg_hrv_rmssd_ms, row.resting_heart_rate_bpm, row.avg_spo2_percent)).map(row => row.date)),
      new Set(data.workouts.map(row => localDay(row.start_time, query.zone))),
      new Set(data.body.map(row => new Date(row.timestamp).toISOString().slice(0, 10))),
    ];
    const rows = dates(query).map(label => {
      const present = sets.map(set => Number(set.has(label)));
      return { label, values: [present.reduce((total, value) => total + value, 0), ...present] };
    });
    const names = ['Categories', 'Activity', 'Sleep', 'Recovery', 'Workouts', 'Body'];
    const missing = names.slice(1).filter((_, i) => rows.every(row => row.values[i + 1] === 0));
    return { unit: 'categories', comparison: 'separate', legendNote: '0–5 recorded categories per day', names, rows, missing };
  },
  render: renderHeat,
} satisfies Chart;
