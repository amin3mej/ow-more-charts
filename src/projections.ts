import { number, type Plot } from './chart.ts';
import { bodyDay, completedEnd, dayMs, shift, type Data, type Query } from './data.ts';
import { type Goal, type ProjectionMetric } from './personal-config.ts';
import { longRun, median, monday, positive, runs } from './training.ts';

type Reading = { date: string; value: number };
const weeks = (from: string, to: string) => (Date.parse(to) - Date.parse(from)) / dayMs / 7;
export const metricDetails = {
  weight: ['Weight', 'kg'], body_fat_percentage: ['Body fat', '%'], lean_body_mass: ['Lean body mass', 'kg'],
  bmi: ['BMI', 'kg/m²'], vo2_max: ['VO₂ max', 'mL/kg/min'], steps: ['Steps', 'steps/day'],
  resting_hr: ['Resting HR', 'bpm'], weekly_running_km: ['Weekly running distance', 'km/week'],
  long_run_km: ['Long-run distance', 'km'],
} as const;
export type FitWindow = 4 | 8 | 12;
const maxProjectionDays = 365;

export function metricReadings(metric: ProjectionMetric, data: Data, query: Query) {
  const to = completedEnd(query);
  const series = allReadings(metric, data, { ...query, to });
  return { ...series, rows: series.rows.filter(row => row.date <= to) };
}

function allReadings(metric: ProjectionMetric, data: Data, query: Query) {
  if (metric === 'steps') return { label: 'Steps', unit: 'steps/day',
    rows: data.activity.flatMap(row => number(row.steps) === null ? [] : [{ date: row.date, value: row.steps! }]) };
  if (metric === 'resting_hr') return { label: 'Resting HR', unit: 'bpm',
    rows: data.recovery.flatMap(row => number(row.resting_heart_rate_bpm) === null ? [] :
      [{ date: row.date, value: row.resting_heart_rate_bpm! }]) };
  if (metric === 'weekly_running_km') {
    const totals = new Map<string, number>();
    for (const { workout, day } of runs(data, query)) {
      const end = shift(monday(day), 6);
      if (end > query.to) continue;
      const distance = workout.distance_meters;
      if (!positive(distance)) {
        totals.set(end, NaN);
      } else {
        totals.set(end, (totals.get(end) ?? 0) + distance / 1000);
      }
    }
    return { label: 'Weekly running distance', unit: 'km/week', rows: [...totals].filter(([, value]) => Number.isFinite(value)).map(([date, value]) => ({ date, value })) };
  }
  if (metric === 'long_run_km') {
    const longest = new Map<string, number>();
    for (const { day, workout } of runs(data, query)) {
      if (longRun(workout, query)) longest.set(day, Math.max(longest.get(day) ?? 0, workout.distance_meters! / 1000));
    }
    return { label: 'Long-run distance', unit: 'km', rows: [...longest].map(([date, value]) => ({ date, value })) };
  }
  const [label, unit] = metricDetails[metric];
  const type = metric === 'bmi' ? 'body_mass_index' : metric;
  return { label, unit, rows: data.body.filter(row => row.type === type && number(row.value) !== null)
    .map(row => ({ date: bodyDay(row), value: row.value })) };
}

function quantile(sorted: number[], p: number) {
  const index = (sorted.length - 1) * p;
  const left = Math.floor(index);
  return sorted[left] + (sorted[Math.ceil(index)] - sorted[left]) * (index - left);
}

export function fitProjection(rows: Reading[], asOf: string, goal: Goal, span: FitWindow) {
  const observed = rows.filter(row => Number.isFinite(row.value) && row.date >= shift(asOf, -(span * 7 - 1)) && row.date <= asOf)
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
  const horizon = goal.by ? weeks(asOf, goal.by) : null;
  const lowerSlope = quantile(slopes, 0.25);
  const upperSlope = quantile(slopes, 0.75);
  const estimate = (at: number) => ({
    center: intercept + slope * at,
    low: intercept + (at < 0 ? upperSlope : lowerSlope) * at - spread,
    high: intercept + (at < 0 ? lowerSlope : upperSlope) * at + spread,
  });
  const sign = goal.direction === 'at-most' ? -1 : 1;
  const reached = sign * (latest.value - goal.target) >= 0;
  const direction = slope === 0 ? 'flat' : sign * slope > 0 ? 'toward target' : 'away from target';

  function crossing(level: number, rate: number) {
    const gap = sign * (goal.target - level);
    if (gap <= 0) return asOf;
    if (sign * rate <= 0) return null;
    const days = Math.ceil(7 * gap / (sign * rate) - 1e-9);
    return days <= maxProjectionDays ? shift(asOf, days) : null;
  }

  const dates = !reached && direction === 'toward target' ? {
    estimate: crossing(intercept, slope),
    optimistic: crossing(intercept + sign * spread, sign === 1 ? upperSlope : lowerSlope),
    pessimistic: crossing(intercept - sign * spread, sign === 1 ? lowerSlope : upperSlope),
  } : null;
  return {
    span, sampleWeeks: points.length, latest, slope, estimate, reached, direction, dates,
    sparse: points.length <= span / 2 || weeks(latest.date, asOf) >= 2,
    needed: horizon !== null && horizon > 0 ? (reached ? 0 : (goal.target - latest.value) / horizon) : null,
    due: horizon !== null && horizon >= 0 && horizon * 7 <= maxProjectionDays ? estimate(horizon) : null,
    deadlineMiss: Boolean(goal.by && !reached && (!dates?.estimate || dates.estimate > goal.by)),
  };
}

export function projectionPlot(rows: Reading[], asOf: string, goal: Goal, unit: string,
  fit: ReturnType<typeof fitProjection>, window: FitWindow = fit?.span ?? 8): Plot {
  const from = shift(asOf, -(window * 7 - 1));
  const observed = new Map(rows.filter(row => row.date >= from && row.date <= asOf).map(row => [row.date, row.value]));
  const candidate = [goal.by, fit?.dates?.estimate, fit?.dates?.optimistic, fit?.dates?.pessimistic]
    .filter((date): date is string => Boolean(date && date > asOf && date <= shift(asOf, maxProjectionDays)));
  const end = fit ? candidate.sort().at(-1) ?? asOf : asOf;
  const labels = new Set([...observed.keys(), from, asOf, end]);
  return { unit, coverage: [{ label: 'Readings', observed: observed.size, days: window * 7 }],
    notes: ['Fit uses completed days.'], names: ['Observed', 'Robust trend', 'Range low', 'Range high'], band: [2, 3], pointColumns: [0],
    guides: [{ label: 'Target', value: goal.target }], missing: observed.size ? [] : ['Recorded values in the selected fit window'],
    rows: [...labels].sort().map(label => {
      const value = fit?.estimate(weeks(asOf, label));
      return { label, values: [observed.get(label) ?? null, value?.center ?? null, value?.low ?? null, value?.high ?? null] };
    }) };
}
