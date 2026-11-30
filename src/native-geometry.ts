import type { Plot, Row } from './chart.ts';

type Point = { at: number; value: number };
type Line = { type: string; label: string; unit: string; points: Point[] };

const day = (label: string) => /^\d{4}-\d\d(?:-\d\d)?/.exec(label)?.[0];
const atDate = (label: string) => Date.parse(day(label) ?? '');
const dateLabel = (at: number) => Number.isFinite(at) ? new Date(at).toISOString().slice(0, 10) : '';

export function nativeGeometry(plot: Plot, previous?: Plot) {
  const scatter = plot.comparison === 'scatter';
  const labels = plot.rows.map(row => row.label);
  if (previous && !scatter && !plot.categorical) labels.push(...previous.rows.slice(labels.length).map(row => 'Prior ' + row.label));
  const chronological = !plot.categorical && labels.length > 0 && labels.every(label => Number.isFinite(atDate(label))) &&
    new Set(labels.map(atDate)).size === labels.length;
  const x = (row: Row, i: number) => scatter ? row.values[0]! : chronological ? atDate(row.label) : i;
  const series: Line[] = [];
  const detail = {
    segments: {} as Record<string, Point[][]>, markers: [] as string[], dashed: [] as string[], muted: [] as string[],
    flag: [] as Point[], band: [] as { low: Point[]; high: Point[] }[],
  };

  function build(rows: Row[], column: number, type: string, label: string, pointsOnly: boolean, prior = false) {
    const points: Point[] = [];
    const chunks: Point[][] = [];
    let chunk: Point[] = [];
    for (const [i, row] of rows.entries()) {
      const value = row.values[column];
      if (value == null) {
        if (chunk.length) chunks.push(chunk);
        chunk = [];
        continue;
      }
      const at = prior && !scatter ? (chronological ? atDate(labels[i]) : i) : x(row, i);
      if (!Number.isFinite(at)) continue;
      const point = { at, value };
      points.push(point);
      chunk.push(point);
    }
    if (chunk.length) chunks.push(chunk);
    if (points.length) {
      series.push({ label, type, unit: plot.unit, points });
      detail.segments[label] = pointsOnly ? [] : chunks;
      if (pointsOnly || chunks.some(points => points.length === 1)) detail.markers.push(label);
      if (prior) detail.dashed.push(label);
    }
  }

  for (const [column, name] of plot.names.entries()) {
    if (plot.hiddenColumns?.includes(column) || plot.band?.includes(column) || (scatter && column === 0)) continue;
    const provisional = plot.provisionalColumn === column;
    const point = scatter || provisional || Boolean(plot.pointColumns?.includes(column));
    if (provisional) detail.muted.push(name);
    build(plot.rows, column, provisional ? plot.names[0] : name, name, point);
    const previousColumn = previous?.names.indexOf(name) ?? -1;
    if (previous && previousColumn >= 0) {
      const prior = plot.categorical ? labels.map(label =>
        previous.rows.find(row => row.label === label) ?? { label, values: [] }) : previous.rows;
      build(prior, previousColumn, name, name + ' · previous', point, true);
    }
  }
  const axis = scatter ? series.flatMap(line => line.points.map(point => point.at))
    : labels.map((label, i) => chronological ? atDate(label) : i);
  const from = axis.length ? Math.min(...axis) : 0;
  const to = axis.length ? Math.max(...axis) : 1;
  for (const guide of plot.guides ?? []) {
    series.push({ type: guide.label, label: guide.label, unit: plot.unit,
      points: [{ at: from, value: guide.value }, { at: to, value: guide.value }] });
    detail.dashed.push(guide.label);
  }
  if (plot.band) {
    const [low, high] = plot.band;
    let section: (typeof detail.band)[number] | undefined;
    for (const [i, row] of plot.rows.entries()) {
      if (row.values[low] == null || row.values[high] == null) {
        section = undefined;
        continue;
      }
      if (!section) {
        section = { low: [], high: [] };
        detail.band.push(section);
      }
      section.low.push({ at: x(row, i), value: row.values[low] });
      section.high.push({ at: x(row, i), value: row.values[high] });
    }
    if (detail.band.length) {
      // The envelope participates in the shared scale. Its values are also available in CSV.
      for (const edge of ['low', 'high'] as const) {
        const label = plot.names[edge === 'low' ? low : high];
        series.push({ type: plot.names[0], label, unit: plot.unit, points: detail.band.flatMap(part => part[edge]) });
        detail.segments[label] = [];
      }
    }
  }
  const flagIndex = plot.names.findIndex(name => name.includes('(1=yes)'));
  if (flagIndex >= 0) {
    detail.flag = plot.rows.flatMap((row, i) => row.values[flagIndex] === 1 && row.values[0] != null
      ? [{ at: x(row, i), value: row.values[0] }] : []);
  }
  return {
    series, from, to, detail,
    formatTime: (value: number) => scatter ? value.toFixed(1) : chronological ? dateLabel(value) : labels[Math.round(value)] ?? '',
  };
}
