import { emptyData, shift, type Data, type Query } from '../src/data.ts';

export const query: Query = { from: '2025-01-06', to: '2025-01-09', zone: 'Europe/Amsterdam' };

export function oneDevice(): Data {
  const data = emptyData();
  const day = query.from;
  const third = shift(day, 2);
  data.activity = [
    { date: shift(day, -1), steps: 4000, active_minutes: 10, active_calories_kcal: 100 },
    { date: day, steps: 8000, active_minutes: 40, active_calories_kcal: 200 },
    { date: shift(day, 1), steps: 9000, active_minutes: 50, active_calories_kcal: 300 },
    { date: query.to, steps: 0, active_minutes: 0, active_calories_kcal: 0 },
  ];
  data.recovery = [
    ...Array.from({ length: 7 }, (_, index) => ({
      date: shift(day, index - 7), resting_heart_rate_bpm: null, avg_hrv_rmssd_ms: 40, avg_spo2_percent: null,
    })),
    { date: day, resting_heart_rate_bpm: 57, avg_hrv_rmssd_ms: 50, avg_spo2_percent: 97 },
    { date: third, resting_heart_rate_bpm: 61, avg_hrv_rmssd_ms: null, avg_spo2_percent: 98 },
  ];
  data.sleep = [
    { date: day, duration_minutes: 420, efficiency_percent: 90, avg_respiratory_rate: 14,
      start_time: shift(day, -1) + 'T22:00:00Z', end_time: day + 'T05:30:00Z', zone_offset: '+01:00',
      stages: { light_minutes: 250, deep_minutes: 80, rem_minutes: 90, awake_minutes: 30 } },
    { date: third, duration_minutes: 360, efficiency_percent: 80, avg_respiratory_rate: null,
      start_time: third + 'T00:00:00Z', end_time: third + 'T06:15:00Z', zone_offset: null, stages: null },
  ];
  data.workouts = [
    { start_time: shift(day, -1) + 'T23:30:00Z', duration_seconds: 1800, distance_meters: 5000,
      hr_zones: { zones: [{ zone: 1, seconds: 600 }, { zone: 2, seconds: 1200 }] } },
    { start_time: third + 'T12:30:00Z', duration_seconds: 900, distance_meters: null, hr_zones: null },
  ];
  data.body = [
    { type: 'weight', timestamp: day + 'T00:00:00Z', value: 73.2 },
    { type: 'body_fat_percentage', timestamp: third + 'T00:00:00Z', value: 19 },
    { type: 'height', timestamp: day + 'T00:00:00Z', value: 175 },
    { type: 'body_mass_index', timestamp: day + 'T00:00:00Z', value: 23.9 },
    { type: 'lean_body_mass', timestamp: third + 'T00:00:00+02:00', zone_offset: '+02:00', value: 56.8 },
    { type: 'vo2_max', timestamp: third + 'T00:00:00+02:00', value: 42.1 },
    { type: 'heart_rate_variability_sdnn', timestamp: day + 'T00:00:00Z', value: 36 },
    { type: 'heart_rate_variability_sdnn', timestamp: shift(query.to, -1) + 'T23:00:00Z', zone_offset: '+01:00', value: 45 },
    { type: 'respiratory_rate', timestamp: third + 'T00:00:00Z', value: 15 },
  ];
  return data;
}
