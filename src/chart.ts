import { bodyDay, completedEnd, dates, localDay, shift, type BodyType, type Data, type Kind, type Maybe, type Query, type Range } from './data.ts';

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
  notes?: string[];
  coverage?: Coverage[];
  provisionalColumn?: number;
  table?: { columns: string[]; rows: string[][] };
  stack?: boolean;
  clock?: boolean;
  zero?: boolean;
  band?: [number, number];
  categorical?: boolean;
  lineColumns?: number[];
  comparison?: 'scatter' | 'separate';
  legendNote?: string;
  hiddenColumns?: number[];
  pointColumns?: number[];
  guides?: { label: string; value: number }[];
  status?: { tone: 'green' | 'amber' | 'red' | 'neutral'; text: string };
}
export type ChartGroup = 'Activity' | 'Recovery' | 'Sleep' | 'Workouts' | 'Body' | 'Patterns';

export interface Chart {
  id: string;
  title: string;
  description: string;
  group: ChartGroup;
  alsoIn?: ChartGroup[];
  personal?: boolean;
  packOrder?: number;
  half?: boolean;
  showStats?: boolean;
  soFar?: boolean;
  order: number;
  fetch: readonly Kind[];
  lookback?: number;
  wide?: boolean;
  transform: (data: Data, query: Query) => Plot;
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

type Coverage = { label: string; observed: number; days: number; mean?: boolean };

export function dayCoverage<T>(label: string, days: string[], values: Map<string, T>, mean = false): Coverage {
  return { label, observed: days.filter(day => values.get(day) != null).length, days: days.length, mean };
}

export function windowCoverage<T>(label: string, values: Map<string, T>, end: string, days: number, mean = true) {
  return dayCoverage(label, dates({ from: shift(end, 1 - days), to: end }), values, mean);
}

export function coverageText({ label, observed, days, mean }: Coverage) {
  const sparse = mean && observed > 0 && (observed < 3 || observed * 2 < days);
  return `${label ? label + ' · ' : ''}${observed} of ${days} days${sparse ? ' · sparse mean' : ''}`;
}

export function readingsByDay<T extends { date: string }>(rows: T[], read: (row: T) => unknown) {
  return new Map(rows.map(row => [row.date, number(read(row))]));
}

export function workoutCoverage(data: Data, query: Query) {
  const days = new Set(data.workouts.map(row => localDay(row.start_time, query.zone)));
  return dates(query).filter(day => days.has(day));
}

export function runChart(chart: Chart, data: Data, query: Query): Plot {
  const to = completedEnd(query);
  const completed = { ...query, to };
  const through = <T>(rows: T[], day: (row: T) => string) => rows.filter(row => day(row) <= to);
  const filtered: Data = {
    activity: through(data.activity, row => row.date),
    recovery: through(data.recovery, row => row.date),
    sleep: through(data.sleep, row => row.date),
    body: through(data.body, bodyDay),
    workouts: through(data.workouts, row => localDay(row.start_time, query.zone)),
    gym: through(data.gym, row => row.date),
  };
  const plot = chart.transform(filtered, completed);
  if (!plot.coverage) {
    const days = dates(completed);
    const observed = new Set(plot.rows.filter(row => row.values[0] != null).map(row => row.label));
    const dailyRows = plot.rows.every(row => days.includes(row.label)) && plot.rows.length === days.length;
    if (dailyRows && chart.fetch.length === 1 && chart.id !== 'training-load') {
      for (const [index, label] of plot.names.entries()) {
        if (plot.lineColumns?.includes(index) || plot.hiddenColumns?.includes(index) || plot.band?.includes(index)) continue;
        const values = new Map(plot.rows.map(row => [row.label, row.values[index]]));
        (plot.coverage ??= []).push(dayCoverage(label, days, values));
      }
    } else {
      const byKind: Partial<Record<Kind, string[]>> = {};
      for (const kind of chart.fetch) {
        switch (kind) {
          case 'workouts': byKind[kind] = workoutCoverage(filtered, completed); break;
          case 'body': byKind[kind] = filtered.body.map(bodyDay); break;
          default: byKind[kind] = filtered[kind].map(row => row.date);
        }
      }
      plot.coverage = chart.fetch.map(kind =>
        dayCoverage(kind + ' records', days, new Map(byKind[kind]?.map(day => [day, true]))));
    }
    if (chart.id === 'coverage') plot.coverage = [{
      label: 'Any recorded category', observed: days.filter(day => observed.has(day) &&
        (plot.rows.find(row => row.label === day)?.values[0] ?? 0) > 0).length, days: days.length,
    }];
  }
  if (to < query.to) {
    plot.notes = [...(plot.notes ?? []), 'Unfinished days excluded. Completed through ' + to + '.'];
    if (chart.soFar && query.today && query.today >= query.from && query.today <= query.to && !plot.stack) {
      const day = query.today;
      const raw = chart.transform(data, { ...query, from: day, to: day }).rows[0]?.values[0];
      if (raw != null) {
        plot.notes.push(`Today so far · ${raw.toLocaleString(undefined, { maximumFractionDigits: 1 })} ${plot.unit}.`);
        plot.provisionalColumn = plot.names.length;
        plot.names.push('Today so far');
        for (const row of plot.rows) row.values.push(null);
        for (const label of dates({ from: to >= query.from ? shift(to, 1) : query.from, to: day })) {
          const values = Array<Maybe>(plot.names.length).fill(null);
          if (label === day) values[plot.provisionalColumn] = raw;
          plot.rows.push({ label, values });
        }
      }
    }
  }
  return plot;
}

export function calendarBuckets(range: Range, key: (day: string) => string) {
  const groups = new Map<string, string[]>();
  for (const day of dates(range)) {
    const label = key(day);
    const group = groups.get(label);
    if (group) group.push(day);
    else groups.set(label, [day]);
  }
  return groups;
}

export function groupedDaily(values: Map<string, Maybe>, query: Query, key: (day: string) => string,
  label: string, unit: string, aggregate: (values: Maybe[]) => Maybe): Plot {
  const groups = [...calendarBuckets(query, key)];
  const rows = groups.map(([label, days]) => ({ label, values: [aggregate(days.map(day => values.get(day) ?? null))] }));
  return { names: [label], unit, rows, missing: rows.some(row => row.values[0] != null) ? [] : [label],
    coverage: groups.map(([label, days]) => dayCoverage(label, days, values, aggregate === mean)) };
}
