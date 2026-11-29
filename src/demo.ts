import { defaultPersonal } from './personal-config.ts';
import { dates, emptyData, shift, type Dataset, type Query } from './data.ts';

export const demoEnd = '2026-06-14';
export const demoPersonal = { ...defaultPersonal,
  weeklyPlan: [{ date: '2026-06-01', km: 26 }, { date: '2026-06-08', km: 28 }],
  longRunTargets: [{ date: '2026-06-13', km: 15.5 }],
  resultDates: ['2026-06-06'], weightGoalsKg: [72, 70], maxHrBpm: 185,
  targets: [{ metric: 'weight' as const, target: 71, by: '2026-07-26', direction: 'at-most' as const }],
};
const demoStart = '2025-01-01';
const frequentWeightStart = shift(demoEnd, -5);

export function demoDataset(query: Query): Dataset {
  const data = emptyData();
  for (const date of dates({ from: shift(query.from, -1), to: shift(query.to, 1) })) {
    if (date < demoStart || date > demoEnd) continue;
    const index = Math.round((Date.parse(date) - Date.parse(demoStart)) / 86_400_000);
    const variation = Math.sin(index * 1.41) * 0.55 + Math.cos(index * 0.68) * 0.45;
    const steps = Math.round(8250 + 3850 * variation + 850 * Math.sin(index * 0.071));
    const sleep = Math.round(431 + 62 * variation + 23 * Math.cos(index * 0.29));
    if (index % 19 !== 0) {
      data.activity.push({ date, steps, active_minutes: Math.round(steps / 166 + 5 * variation),
        active_calories_kcal: Math.round(steps / 19 + 41 * variation) });
    }
    if (index % 17 !== 0) {
      data.recovery.push({ date, resting_heart_rate_bpm: Math.round(57 - variation * 5 + 2 * Math.sin(index * 0.13)),
        avg_hrv_rmssd_ms: Math.round(52 + variation * 15 + 5 * Math.cos(index * 0.19)),
        avg_spo2_percent: Math.round((97 + 1.3 * variation) * 10) / 10 });
    }
    if (index % 23 !== 0) {
      const clock = (minutes: number) => `${String(Math.floor(minutes / 60)).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}:00Z`;
      const bed = 1340 + Math.round(35 * Math.sin(index * 0.72));
      const awake = 17 + Math.round(7 * variation);
      const deep = Math.round(sleep * 0.23 + 13 * variation);
      const rem = Math.round(sleep * 0.25 - 12 * variation);
      data.sleep.push({ date, start_time: shift(date, -1) + 'T' + clock(bed),
        end_time: date + 'T' + clock(bed + sleep + awake - 1440), zone_offset: '+00:00',
        duration_minutes: sleep, efficiency_percent: +(100 * sleep / (sleep + awake)).toFixed(1),
        avg_respiratory_rate: +(14.7 + 1.1 * variation).toFixed(1),
        avg_spo2_percent: +(96.5 + 1.2 * variation).toFixed(1),
        stages: index % 11 === 0 ? null : { awake_minutes: awake, deep_minutes: deep,
          light_minutes: sleep - deep - rem, rem_minutes: rem } });
    }
    const weekday = new Date(date).getUTCDay();
    if ([2, 4, 6].includes(weekday)) {
      const distance = weekday === 6 ? Math.round(14300 + 1100 * variation + 1100 * Math.sin(index * 0.07))
        : Math.round(6100 + 900 * variation);
      const duration = Math.round(distance * (0.35 + 0.03 * variation) / 2) * 2;
      const start = date + 'T16:30:00Z';
      const end_time = new Date(Date.parse(start) + duration * 1000).toISOString();
      data.workouts.push({ type: 'running', start_time: start, end_time, avg_heart_rate_bpm: Math.round(133 + 10 * variation),
        duration_seconds: duration, distance_meters: distance,
        laps: weekday === 6 ? [0, 1].map(i => ({
          start_time: new Date(Date.parse(start) + i * duration * 500).toISOString(),
          elapsed_seconds: duration / 2, distance_meters: distance / 2,
          avg_heart_rate: 138 + i * (index % 3 === 0 ? 10 : 4),
        })) : [],
        hr_zones: index % 13 === 0 ? null : { zones: [0.14, 0.34, 0.30, 0.17, 0.05]
          .map((part, i) => ({ zone: i + 1, seconds: Math.round(part * duration) })) } });
    }
    if ([1, 5].includes(weekday)) {
      data.gym.push({ date, sets: [{ lift: 'Squat', kg: Math.round(65 + variation * 9), reps: 5 },
        { lift: 'Row', kg: Math.round(42 + variation * 5), reps: 8 }] });
    }
    const timestamp = date + 'T00:00:00Z';
    if (date >= frequentWeightStart || index % 3 === 0) {
      const weight = 73.6 + 0.6 * variation + 0.8 * Math.sin(index * 0.03);
      data.body.push({ timestamp, type: 'weight', value: +weight.toFixed(1) });
    }
    if (index % 5 === 0) {
      const fat = 19 + 1.1 * Math.cos(index * 0.02) + 0.8 * variation;
      data.body.push({ timestamp, type: 'body_fat_percentage', value: +fat.toFixed(1) });
    }
    if (index % 13 === 0) {
      const lean = 57.8 + 0.7 * Math.sin(index * 0.02) + 0.4 * variation;
      data.body.push({ timestamp, type: 'lean_body_mass', value: +lean.toFixed(1) });
    }
    if (index % 40 === 0) data.body.push({ timestamp, type: 'height', value: 174 });
    if (index % 11 === 0) data.body.push({ timestamp, type: 'body_mass_index', value: +(24.2 + 0.4 * variation).toFixed(1) });
    if (index % 4 === 0) data.body.push({ timestamp, type: 'vo2_max', value: +(42 + 3 * variation + Math.sin(index * 0.04)).toFixed(1) });
    if (index % 9 !== 0) data.body.push({ timestamp, type: 'heart_rate_variability_sdnn', value: +(42 + 11 * variation).toFixed(1) });
    if (index % 8 !== 0) data.body.push({ timestamp, type: 'respiratory_rate', value: +(15.1 + 0.9 * variation).toFixed(1) });
  }
  return { data, errors: {} };
}
