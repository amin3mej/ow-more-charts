import { mean, number } from './chart.ts';
import { completedEnd, length, shift, type Data, type Query } from './data.ts';

export function monthShift(month: string, delta: number) {
  const date = new Date(month + '-01T00:00:00Z');
  date.setUTCMonth(date.getUTCMonth() + delta);
  return date.toISOString().slice(0, 7);
}

export function monthlySteps(data: Data, query: Query) {
  const values = new Map(data.activity.map(row => [row.date, number(row.steps)]));
  const monthly = (month: string, through: string) => [...values]
    .filter(([day, value]) => day.startsWith(month) && day <= through && value !== null).map(([, value]) => value);
  const rows = [];
  const requestedEnd = completedEnd(query);
  for (let month = query.from.slice(0, 7); month <= requestedEnd.slice(0, 7); month = monthShift(month, 1)) {
    const end = shift(monthShift(month, 1) + '-01', -1);
    const through = end < requestedEnd ? end : requestedEnd;
    const partial = through < end;
    const prior = monthShift(month, -1);
    const priorEnd = shift(month + '-01', -1);
    const cutoff = partial ? prior + through.slice(7) : priorEnd;
    const current = monthly(month, through);
    const previous = monthly(prior, cutoff < priorEnd ? cutoff : priorEnd);
    const avg = mean(current);
    const priorAvg = mean(previous);
    rows.push({ month, through, partial, count: current.length, days: length({ from: month + '-01', to: through }), priorCount: previous.length,
      priorDays: length({ from: prior + '-01', to: cutoff < priorEnd ? cutoff : priorEnd }), avg, priorAvg,
      change: avg === null || priorAvg === null || priorAvg === 0 ? null : 100 * (avg / priorAvg - 1) });
  }
  return rows;
}
