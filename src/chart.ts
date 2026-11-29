import type { EChartsOption } from 'echarts';
import { bodyDay, dates, shift, type BodyType, type Data, type Kind, type Maybe, type Query } from './data.ts';

export interface Row {
  label: string;
  values: Maybe[];
}
export interface Plot {
  unit: string;
  names: string[];
  rows: Row[];
  missing: string[];
  xUnit?: string;
  stack?: boolean;
  clock?: boolean;
  zero?: boolean;
  band?: [number, number];
  categorical?: boolean;
  lineColumns?: number[];
  comparison?: 'scatter' | 'separate';
  legendNote?: string;
}
export type Render = (plot: Plot, before: Plot | undefined, colors: Colors) => EChartsOption;
export type Colors = { ink: string; muted: string; grid: string; background: string };
export type ChartGroup = 'Activity' | 'Recovery' | 'Sleep' | 'Workouts' | 'Body' | 'Patterns';

export interface Chart {
  id: string;
  title: string;
  description: string;
  group: ChartGroup;
  alsoIn?: ChartGroup[];
  showStats?: boolean;
  order: number;
  fetch: readonly Kind[];
  lookback?: number;
  wide?: boolean;
  transform: (data: Data, query: Query) => Plot;
  render: Render;
}

export function number(value: unknown): Maybe {
  return typeof value === 'number' && Number.isFinite(value) ? value : null;
}

export function mean(values: Maybe[]): Maybe {
  const observed = values.filter(value => value !== null);
  return observed.length ? observed.reduce((total, value) => total + value, 0) / observed.length : null;
}

export function sum(values: Maybe[]): Maybe {
  const observed = values.filter(value => value !== null);
  return observed.length ? observed.reduce((total, value) => total + value, 0) : null;
}

export function daily<T extends { date: string }>(
  records: T[], query: Query, columns: { label: string; read: (row: T) => unknown }[], unit: string,
): Plot {
  const byDay = new Map(records.map(row => [row.date, row]));
  const rows = dates(query).map(label => {
    const row = byDay.get(label);
    return { label, values: columns.map(column => row ? number(column.read(row)) : null) };
  });
  return {
    rows, unit, names: columns.map(column => column.label),
    missing: columns.filter((_, i) => rows.every(row => row.values[i] === null)).map(column => column.label),
  };
}

export function dailyBody(data: Data, query: Query, type: BodyType, label: string, unit: string): Plot {
  const records = data.body.filter(row => row.type === type)
    .map(row => ({ date: bodyDay(row), value: row.value }));
  return daily(records, query, [{ label, read: row => row.value }], unit);
}

export function dailyStats(plot: Plot) {
  const observed = plot.rows.flatMap(row => row.values[0] == null ? [] : [{ day: row.label, value: row.values[0] }]);
  if (!observed.length) return undefined;
  const values = observed.map(row => row.value);
  return { latest: observed[observed.length - 1], low: Math.min(...values), high: Math.max(...values), days: observed.length };
}

export function windowValues(map: Map<string, Maybe>, day: string, days: number) {
  return dates({ from: shift(day, 1 - days), to: day }).map(date => map.get(date) ?? null);
}

export function weekly(data: Data['workouts'], query: Query, select: (row: Data['workouts'][number]) => Maybe,
  getDay: (timestamp: string, zone: string) => string,
): Row[] {
  const weeks = new Map<string, Maybe[]>();
  for (const date of dates(query)) {
    const monday = shift(date, -((new Date(date).getUTCDay() + 6) % 7));
    if (!weeks.has(monday)) weeks.set(monday, []);
  }
  for (const row of data) {
    const date = getDay(row.start_time, query.zone);
    if (date < query.from || date > query.to) continue;
    const monday = shift(date, -((new Date(date).getUTCDay() + 6) % 7));
    weeks.get(monday)?.push(select(row));
  }
  return [...weeks].map(([label, values]) => ({ label, values: [sum(values)] }));
}
