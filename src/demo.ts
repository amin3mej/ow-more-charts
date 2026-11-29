import { dates, emptyData, shift, type Dataset, type Query } from './data.ts';

export const demoEnd = '2026-06-14';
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
        stages: index % 11 === 0 ? null : { awake_minutes: awake, deep_minutes: deep,
          light_minutes: sleep - deep - rem, rem_minutes: rem } });
    }
    if (index % 7 === 1 || index % 7 === 3 || index % 7 === 5) {
      const duration = Math.round(41 + 17 * variation) * 60;
      data.workouts.push({ start_time: date + 'T16:30:00Z',
        duration_seconds: duration, distance_meters: Math.round(duration * 2.5),
        hr_zones: index % 13 === 0 ? null : { zones: [0.14, 0.34, 0.30, 0.17, 0.05]
          .map((part, i) => ({ zone: i + 1, seconds: Math.round(part * duration) })) } });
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
