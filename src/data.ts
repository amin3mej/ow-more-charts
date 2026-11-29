export const dayMs = 86_400_000;
export const kinds = ['activity', 'recovery', 'sleep', 'workouts', 'body'] as const;
export type Kind = typeof kinds[number];
export type Range = { from: string; to: string };
export type Query = Range & { zone: string };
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
  stages: { awake_minutes: Maybe; light_minutes: Maybe; deep_minutes: Maybe; rem_minutes: Maybe } | null;
}
export interface Workout {
  start_time: string;
  duration_seconds: Maybe;
  distance_meters: Maybe;
  hr_zones: { zones: { zone: number; seconds: number }[] } | null;
}
export type BodyType = 'weight' | 'body_fat_percentage';
export interface Body {
  timestamp: string;
  type: BodyType;
  value: number;
}
export interface Data {
  activity: Activity[];
  recovery: Recovery[];
  sleep: Sleep[];
  workouts: Workout[];
  body: Body[];
}
export type Dataset = { data: Data; errors: Partial<Record<Kind, string>> };

export function emptyData(): Data {
  return { activity: [], recovery: [], sleep: [], workouts: [], body: [] };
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

export function clockHour(timestamp: string | null, offset: string | null, zone: string): Maybe {
  if (!timestamp || !Number.isFinite(Date.parse(timestamp))) return null;
  const parts = /^([+-])(\d\d):?(\d\d)$/.exec(offset ?? '');
  if (parts) {
    const minutes = (Number(parts[2]) * 60 + Number(parts[3])) * (parts[1] === '-' ? -1 : 1);
    const adjusted = new Date(Date.parse(timestamp) + minutes * 60_000);
    return adjusted.getUTCHours() + adjusted.getUTCMinutes() / 60;
  }
  const time = new Intl.DateTimeFormat('en-GB', {
    timeZone: zone, hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
  }).format(Date.parse(timestamp));
  const [hours, minutes] = time.split(':').map(Number);
  return hours + minutes / 60;
}
