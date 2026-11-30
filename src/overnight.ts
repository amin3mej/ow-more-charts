import { dayCoverage, number, windowCoverage, windowValues, type Plot } from './chart.ts';
import { dates, shift, type Data, type Query, type Sleep } from './data.ts';
import { baseline } from './training.ts';

export function overnight(data: Data, query: Query, field: keyof Sleep, name: string, unit: string, deviation: number): Plot {
  const values = new Map(data.sleep.map(row => [row.date, number(row[field])]));
  const rows = dates(query).map(label => {
    const value = values.get(label) ?? null;
    const ref = baseline(windowValues(values, shift(label, -1), 28));
    const threshold = ref ? ref.avg + deviation : null;
    const flagged = value === null || threshold === null ? null : deviation < 0 ? value <= threshold : value >= threshold;
    return { label, values: [value, ref?.avg ?? null, threshold, flagged === null ? null : Number(flagged)] };
  });
  const last = rows.filter(row => row.values[0] !== null).at(-1);
  const coverage = [dayCoverage(name, dates(query), values)];
  if (last) coverage.push(windowCoverage('Latest reading’s baseline', values, shift(last.label, -1), 28));
  return { unit, coverage, names: [name, '28-night mean', 'Deviation threshold', 'Flag (1=yes)'], hiddenColumns: [3],
    rows, missing: last ? [] : [name], status: last?.values[3] === 1 ? { tone: 'amber', text: 'Latest night crossed the configured deviation threshold' } : undefined };
}
