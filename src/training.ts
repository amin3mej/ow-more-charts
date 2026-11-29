import { mean, type Row } from './chart.ts';
import { dates, localDay, shift, type Data, type Maybe, type Query, type Workout } from './data.ts';
import { defaultPersonal } from './personal-config.ts';

export const settings = (query: Query) => query.personal ?? defaultPersonal;
export const monday = (day: string) => shift(day, -((new Date(day).getUTCDay() + 6) % 7));
export const workoutDay = (workout: Workout, query: Query) => localDay(workout.start_time, query.zone);
export const positive = (value: unknown): value is number => typeof value === 'number' && Number.isFinite(value) && value > 0;

export function runs(data: Data, query: Query) {
  return data.workouts.filter(workout => ['running', 'trail_running', 'treadmill'].includes(workout.type ?? ''))
    .map(workout => ({ workout, day: workoutDay(workout, query) }))
    .filter(row => row.day <= query.to)
    .sort((a, b) => Date.parse(a.workout.start_time) - Date.parse(b.workout.start_time));
}

export function sessionsInRange(data: Data, query: Query) {
  return runs(data, query).filter(run => run.day >= query.from);
}

export function weeklyRows(query: Query, calculate: (week: string) => Maybe[]): Row[] {
  const weeks = new Set(dates(query).map(monday));
  return [...weeks].map(label => ({ label, values: calculate(label) }));
}

export function median(values: number[]): Maybe {
  if (!values.length) return null;
  const ordered = [...values].sort((a, b) => a - b);
  const mid = Math.floor(ordered.length / 2);
  return ordered.length % 2 ? ordered[mid] : (ordered[mid - 1] + ordered[mid]) / 2;
}

export function baseline(values: Maybe[], minimum = 7) {
  const observed = values.filter(value => value != null);
  const avg = mean(observed);
  if (observed.length < minimum || avg === null) return undefined;
  return { avg, sd: Math.sqrt(observed.reduce((total, value) => total + (value - avg) ** 2, 0) / observed.length) };
}

export function pace(workout: Workout): Maybe {
  if (positive(workout.avg_pace_sec_per_km)) return workout.avg_pace_sec_per_km;
  return positive(workout.duration_seconds) && positive(workout.distance_meters)
    ? workout.duration_seconds * 1000 / workout.distance_meters : null;
}

export function longRun(workout: Workout, query: Query) {
  return positive(workout.distance_meters) && workout.distance_meters >= settings(query).longRunMinKm * 1000;
}

export function drift(workout: Workout, tolerance: number): Maybe {
  const laps = [...(workout.laps ?? [])].sort((a, b) => Date.parse(a.start_time) - Date.parse(b.start_time));
  if (laps.length < 2 || !workout.end_time) return null;
  const start = Date.parse(workout.start_time);
  const end = Date.parse(workout.end_time);
  const elapsed = (end - start) / 1000;
  const half = elapsed / 2;
  if (!positive(half)) return null;
  let previousEnd = 0;
  const totals = [{ seconds: 0, beats: 0, metres: 0 }, { seconds: 0, beats: 0, metres: 0 }];
  for (const lap of laps) {
    const at = (Date.parse(lap.start_time) - start) / 1000;
    const stop = at + lap.elapsed_seconds;
    if (at < previousEnd - 2 || at > previousEnd + 2 || stop > elapsed + 2) return null;
    if (at < half && stop > half) return null; // A lap mean cannot tell us the HR of either part.
    const bucket = totals[at < half ? 0 : 1];
    bucket.seconds += lap.elapsed_seconds;
    bucket.beats += lap.avg_heart_rate * lap.elapsed_seconds;
    bucket.metres += lap.distance_meters;
    previousEnd = stop;
  }
  const [a, b] = totals;
  if (Math.abs(half - a.seconds) > 2 || Math.abs(half - b.seconds) > 2 ||
      Math.abs((b.metres / b.seconds) / (a.metres / a.seconds) - 1) > tolerance) return null;
  return (b.beats / b.seconds) / (a.beats / a.seconds) - 1;
}

export function taggedRuns(data: Data, query: Query) {
  const selected = sessionsInRange(data, query);
  const resultDays = new Set(settings(query).resultDates);
  return selected.filter(run => resultDays.has(run.day) && selected.filter(other => other.day === run.day).length === 1);
}
