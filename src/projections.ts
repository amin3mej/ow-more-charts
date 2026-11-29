import { number, type Plot } from './chart.ts';
import { bodyDay, dayMs, shift, type Data, type Query } from './data.ts';
import { type Goal, type ProjectionMetric } from './personal-config.ts';
import { median, monday, positive, runs } from './training.ts';

type Reading = { date: string; value: number };
const weeks = (from: string, to: string) => (Date.parse(to) - Date.parse(from)) / dayMs / 7;
const bodily = {
  weight: ['Weight', 'kg', 'weight'], body_fat_percentage: ['Body fat', '%', 'body_fat_percentage'],
  lean_body_mass: ['Lean body mass', 'kg', 'lean_body_mass'], bmi: ['BMI', 'kg/m²', 'body_mass_index'],
  vo2_max: ['VO₂ max', 'mL/kg/min', 'vo2_max'],
} as const;

export function metricReadings(metric: ProjectionMetric, data: Data, query: Query) {
  if (metric === 'steps') return { label: 'Steps', unit: 'steps/day',
    rows: data.activity.flatMap(row => number(row.steps) === null ? [] : [{ date: row.date, value: row.steps! }]) };
  if (metric === 'resting_hr') return { label: 'Resting HR', unit: 'bpm',
    rows: data.recovery.flatMap(row => number(row.resting_heart_rate_bpm) === null ? [] :
      [{ date: row.date, value: row.resting_heart_rate_bpm! }]) };
  if (metric === 'weekly_running_km') {
    const totals = new Map<string, number>();
    for (const { workout, day } of runs(data, query)) {
      const end = shift(monday(day), 6);
      if (end <= query.to && positive(workout.distance_meters)) totals.set(end, (totals.get(end) ?? 0) + workout.distance_meters / 1000);
    }
    return { label: 'Weekly running distance', unit: 'km/week', rows: [...totals].map(([date, value]) => ({ date, value })) };
  }
  const [label, unit, type] = bodily[metric];
  return { label, unit, rows: data.body.filter(row => row.type === type && number(row.value) !== null)
    .map(row => ({ date: bodyDay(row), value: row.value })) };
}

function quantile(sorted: number[], p: number) {
  const index = (sorted.length - 1) * p;
  const left = Math.floor(index);
  return sorted[left] + (sorted[Math.ceil(index)] - sorted[left]) * (index - left);
}

export function fitProjection(rows: Reading[], asOf: string, goal: Goal, span: 4 | 8 | 12) {
  const observed = rows.filter(row => row.date >= shift(asOf, -(span * 7 - 1)) && row.date <= asOf)
    .sort((a, b) => a.date.localeCompare(b.date));
  const byWeek = new Map<string, Reading[]>();
  for (const row of observed) {
    const key = monday(row.date);
    byWeek.set(key, [...(byWeek.get(key) ?? []), row]);
  }
  const points = [...byWeek.values()].map(group => ({
    at: median(group.map(row => weeks(asOf, row.date)))!,
    value: median(group.map(row => row.value))!,
  }));
  if (points.length < 3 || points[points.length - 1].at - points[0].at < 2) return null;

  const slopes = points.flatMap((a, index) => points.slice(index + 1).map(b => (b.value - a.value) / (b.at - a.at)))
    .sort((a, b) => a - b);
  const slope = quantile(slopes, 0.5);
  const intercept = median(points.map(point => point.value - slope * point.at))!;
  const spread = 1.4826 * median(points.map(point => Math.abs(point.value - (intercept + slope * point.at))))!;
  const latest = observed.at(-1)!;
  const horizon = weeks(asOf, goal.by);
  const estimate = (at: number) => {
    const center = intercept + slope * at;
    const low = intercept + (at < 0 ? quantile(slopes, 0.75) : quantile(slopes, 0.25)) * at - spread;
    const high = intercept + (at < 0 ? quantile(slopes, 0.25) : quantile(slopes, 0.75)) * at + spread;
    return { center, low, high };
  };
  const reached = goal.direction === 'at-most' ? latest.value <= goal.target : latest.value >= goal.target;
  const toward = goal.direction === 'at-most' ? slope < 0 : slope > 0;
  return {
    span, sampleWeeks: points.length, latest, slope, intercept, estimate, reached,
    direction: slope === 0 ? 'flat' : toward ? 'toward target' : 'away from target',
    needed: horizon > 0 ? (goal.target - latest.value) / horizon : null,
    due: horizon >= 0 ? estimate(horizon) : null,
  };
}

export function projectionPlot(rows: Reading[], asOf: string, goal: Goal, unit: string,
  fit: NonNullable<ReturnType<typeof fitProjection>>): Plot {
  const from = shift(asOf, -(fit.span * 7 - 1));
  const observed = new Map(rows.filter(row => row.date >= from && row.date <= asOf).map(row => [row.date, row.value]));
  const forecastDays = goal.by > asOf ? Math.min(366, Math.round(weeks(asOf, goal.by) * 7)) : 0;
  const labels = new Set([...observed.keys(), from, asOf, shift(asOf, forecastDays)]);
  if (forecastDays <= 30) labels.add(goal.by >= asOf ? goal.by : asOf);
  return { unit, names: ['Observed', 'Robust trend', 'Range low', 'Range high'], band: [2, 3], pointColumns: [0],
    guides: [{ label: 'Target', value: goal.target }], missing: [],
    rows: [...labels].sort().map(label => {
      const value = fit.estimate(weeks(asOf, label));
      return { label, values: [observed.get(label) ?? null, value.center, value.low, value.high] };
    }) };
}
