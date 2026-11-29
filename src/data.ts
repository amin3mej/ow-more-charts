import type { PersonalConfig } from './personal-config.ts';

export const dayMs = 86_400_000;
export const kinds = ['activity', 'recovery', 'sleep', 'workouts', 'body', 'gym'] as const;
export type Kind = typeof kinds[number];
export type Range = { from: string; to: string };
export type Query = Range & { zone: string; today?: string; personal?: PersonalConfig };
export type Maybe = number | null;

export interface Activity {
  date: string;
  steps: Maybe;
  active_minutes: Maybe;
  active_calories_kcal: Maybe;
}
export interface Recovery {
  date: string;
  resting_heart_rate_bpm: Maybe;
  avg_hrv_rmssd_ms: Maybe;
  avg_spo2_percent: Maybe;
}
export interface Sleep {
  date: string;
  start_time: string | null;
  end_time: string | null;
  zone_offset: string | null;
  duration_minutes: Maybe;
  efficiency_percent: Maybe;
  avg_respiratory_rate: Maybe;
  avg_spo2_percent?: Maybe;
  stages: { awake_minutes: Maybe; light_minutes: Maybe; deep_minutes: Maybe; rem_minutes: Maybe } | null;
}
export interface WorkoutLap {
  start_time: string;
  elapsed_seconds: number;
  distance_meters: number;
  avg_heart_rate: number;
}
export interface Workout {
  start_time: string;
  type?: string;
  end_time?: string;
  avg_heart_rate_bpm?: Maybe;
  avg_pace_sec_per_km?: Maybe;
  laps?: WorkoutLap[];
  duration_seconds: Maybe;
  distance_meters: Maybe;
  hr_zones: { zones: { zone: number; seconds: number }[] } | null;
}
export const bodyTypes = [
  'weight', 'body_fat_percentage', 'height', 'body_mass_index', 'lean_body_mass', 'vo2_max',
  'heart_rate_variability_sdnn', 'respiratory_rate',
] as const;
export type BodyType = typeof bodyTypes[number];
export interface Body {
  timestamp: string;
  zone_offset?: string | null;
  type: BodyType;
  value: number;
}
export interface GymWorkout {
  date: string;
  sets: { lift: string; kg: number; reps: number }[];
}
export interface Data {
  activity: Activity[];
  recovery: Recovery[];
  sleep: Sleep[];
  workouts: Workout[];
  body: Body[];
  gym: GymWorkout[];
}
export type Dataset = { data: Data; errors: Partial<Record<Kind, string>> };

export function emptyData(): Data {
  return { activity: [], recovery: [], sleep: [], workouts: [], body: [], gym: [] };
}

export function shift(date: string, days: number) {
  return new Date(Date.parse(date) + days * dayMs).toISOString().slice(0, 10);
}

export function length(range: Range) {
  return (Date.parse(range.to) - Date.parse(range.from)) / dayMs + 1;
}

export function previous(range: Range): Range {
  return { from: shift(range.from, -length(range)), to: shift(range.from, -1) };
}

export function dates(range: Range) {
  return Array.from({ length: length(range) }, (_, i) => shift(range.from, i));
}

export function validRange(range: Range, max = 366) {
  const validDate = (d: string) => /^\d{4}-\d{2}-\d{2}$/.test(d) &&
    d >= '1900-01-01' && d <= '2100-12-31' && Number.isFinite(Date.parse(d)) && shift(d, 0) === d;
  return validDate(range.from) && validDate(range.to) && length(range) >= 1 && length(range) <= max;
}

const dateFormatters = new Map<string, Intl.DateTimeFormat>();
export function localDay(timestamp: string | number, zone: string) {
  let formatter = dateFormatters.get(zone);
  if (!formatter) {
    formatter = new Intl.DateTimeFormat('sv-SE', { timeZone: zone, year: 'numeric', month: '2-digit', day: '2-digit' });
    dateFormatters.set(zone, formatter);
  }
  return formatter.format(typeof timestamp === 'number' ? timestamp : Date.parse(timestamp));
}

function offsetMinutes(offset: string | null | undefined) {
  const parts = /^([+-])(\d\d):?(\d\d)$/.exec(offset ?? '');
  if (!parts) return undefined;
  return (Number(parts[2]) * 60 + Number(parts[3])) * (parts[1] === '-' ? -1 : 1);
}

export function bodyDay(row: Body) {
  const minutes = offsetMinutes(row.zone_offset);
  return minutes === undefined ? row.timestamp.slice(0, 10)
    : new Date(Date.parse(row.timestamp) + minutes * 60_000).toISOString().slice(0, 10);
}

export function clockHour(timestamp: string | null, offset: string | null, zone: string): Maybe {
  if (!timestamp || !Number.isFinite(Date.parse(timestamp))) return null;
  const offsetInMinutes = offsetMinutes(offset);
  if (offsetInMinutes !== undefined) {
    const adjusted = new Date(Date.parse(timestamp) + offsetInMinutes * 60_000);
    return adjusted.getUTCHours() + adjusted.getUTCMinutes() / 60;
  }
  const time = new Intl.DateTimeFormat('en-GB', {
    timeZone: zone, hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
  }).format(Date.parse(timestamp));
  const [hours, minutes] = time.split(':').map(Number);
  return hours + minutes / 60;
}
