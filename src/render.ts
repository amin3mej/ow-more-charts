import type { BarSeriesOption, EChartsOption, LineSeriesOption, ScatterSeriesOption } from 'echarts';
import type { Colors, Plot, Render, Row } from './chart.ts';
import { shift } from './data.ts';

export const palette = ['#69bba2', '#8799e3', '#e7ad70', '#cb8dd9', '#dc879c', '#66a5dc'];
const short = (value: string) => /^\d{4}-\d\d-\d\d$/.test(value) ? value.slice(5).replace('-', '/') : value;
const clock = (value: number) => {
  const minutes = (Math.round(value * 60) + 1440) % 1440;
  return `${String(Math.floor(minutes / 60)).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`;
};

function frame(colors: Colors): EChartsOption {
  return {
    animation: false,
    backgroundColor: colors.background,
    color: palette,
    textStyle: { color: colors.ink, fontFamily: 'system-ui, sans-serif' },
    tooltip: { confine: true, renderMode: 'richText' },
    grid: { left: 52, right: 18, top: 14, bottom: 31 },
  };
}

function axis(plot: Plot, colors: Colors): EChartsOption['yAxis'] {
  return {
    type: 'value', scale: !plot.zero && !plot.stack, splitNumber: 4,
    axisLabel: { color: colors.muted, formatter: value => plot.clock ? clock(Number(value)) : String(value) },
    splitLine: { lineStyle: { color: colors.grid, type: 'dashed' } },
  };
}

function aligned(plot: Plot, other: Plot, column: number, count: number) {
  if (plot.categorical) {
    const labels = new Map(other.rows.map(row => [row.label, row.values[column]]));
    return plot.rows.map(row => labels.get(row.label) ?? null);
  }
  return Array.from({ length: count }, (_, i) => other.rows[i]?.values[column] ?? null);
}

function timeline(kind: 'line' | 'bar'): Render {
  return (plot, before, colors) => {
    const series: (BarSeriesOption | LineSeriesOption)[] = [];
    const labels = plot.rows.map(row => row.label);
    if (before && !plot.categorical) {
      labels.push(...before.rows.slice(labels.length).map(row => 'Prior ' + short(row.label)));
    }
    const add = (name: string, values: (number | null)[], index: number, prior = false) => {
      const color = palette[index % palette.length];
      if (kind === 'bar' && !prior && !plot.lineColumns?.includes(index)) {
        series.push({ name, type: 'bar', stack: plot.stack ? 'current' : undefined,
          barMaxWidth: 25, data: values, itemStyle: { color } });
      } else {
        series.push({ name, type: 'line', data: values, connectNulls: false, symbol: 'circle',
          showSymbol: prior || values.filter(value => value != null).length <= 45, symbolSize: prior ? 3 : 4,
          lineStyle: { color, type: prior ? 'dashed' : 'solid', opacity: prior ? 0.7 : 1 },
          itemStyle: { color } });
      }
    };
    if (plot.band) {
      const [low, high] = plot.band;
      series.push(
        { type: 'line', name: 'Baseline low', stack: 'band', data: plot.rows.map(row => row.values[low]),
          symbol: 'none', lineStyle: { opacity: 0 }, areaStyle: { opacity: 0 }, tooltip: { show: false } },
        { type: 'line', name: 'Baseline spread', stack: 'band',
          data: plot.rows.map(row => row.values[low] === null ? null : row.values[high]! - row.values[low]!),
          symbol: 'none', lineStyle: { opacity: 0 }, areaStyle: { color: palette[0], opacity: 0.18 },
          tooltip: { show: false } },
      );
    }
    plot.names.forEach((name, i) => {
      if (plot.band?.includes(i)) return;
      add(name, plot.rows.map(row => row.values[i]), i);
      if (before) {
        const previousColumn = before.names.indexOf(name);
        if (previousColumn >= 0) add(name + ' · previous', aligned(plot, before, previousColumn, labels.length), i, true);
      }
    });
    return {
      ...frame(colors),
      tooltip: { ...frame(colors).tooltip, trigger: 'axis',
        valueFormatter: value => value == null || value === '-' ? '—'
          : plot.clock ? clock(Number(value)) : Number(value).toLocaleString(undefined, { maximumFractionDigits: 2 }) },
      xAxis: { type: 'category', data: labels, boundaryGap: kind === 'bar',
        axisLabel: { color: colors.muted, formatter: short, hideOverlap: true },
        axisLine: { lineStyle: { color: colors.grid } }, axisTick: { show: false } },
      yAxis: axis(kind === 'bar' ? { ...plot, zero: true } : plot, colors),
      series,
    };
  };
}

export const renderLine = timeline('line');
export const renderBars = timeline('bar');

export const renderScatter: Render = (plot, before, colors) => {
  const points = (rows: Row[], name: string, color: string): ScatterSeriesOption => ({
    name, type: 'scatter', symbolSize: 8, itemStyle: { color },
    data: rows.map(row => ({ name: row.label, value: row.values })),
  });
  return {
    ...frame(colors),
    xAxis: { type: 'value', scale: true, name: plot.xUnit, nameLocation: 'middle', nameGap: 26,
      axisLabel: { color: colors.muted }, splitLine: { lineStyle: { color: colors.grid, type: 'dashed' } } },
    grid: { left: 45, right: 24, top: 14, bottom: 54 },
    yAxis: axis(plot, colors),
    series: [points(plot.rows, 'Selected', palette[0]), ...(before ? [points(before.rows, 'Previous', palette[1])] : [])],
  };
};

export const renderHeat: Render = (plot, before, colors) => {
  const first = plot.rows[0]?.label;
  const start = first ? shift(first, -((new Date(first).getUTCDay() + 6) % 7)) : '';
  const offset = first ? (new Date(first).getUTCDay() + 6) % 7 : 0;
  const weeks = Math.ceil((plot.rows.length + offset) / 7);
  const cells = plot.rows.map((row, i) => {
    const slot = i + offset;
    return { name: before?.rows[i] ? row.label + ' / ' + before.rows[i].label : row.label,
      value: [Math.floor(slot / 7), slot % 7, row.values[0] ?? 0, before?.rows[i]?.values[0] ?? 0] };
  });
  return {
    ...frame(colors),
    grid: { left: 44, right: 12, top: 9, bottom: 27 },
    xAxis: { type: 'category', data: Array.from({ length: weeks }, (_, i) => short(shift(start, i * 7))),
      axisLabel: { color: colors.muted, hideOverlap: true }, axisTick: { show: false } },
    yAxis: { type: 'category', inverse: true, data: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'],
      axisLabel: { color: colors.muted }, axisTick: { show: false } },
    visualMap: { show: false, min: 0, max: 5, dimension: 2, inRange: { color: [colors.grid, '#319c80'] } },
    tooltip: { ...frame(colors).tooltip, formatter: item => {
      const point = Array.isArray(item) ? item[0] : item;
      const values = point.value as number[];
      return `${point.name}\n${values[2]} of 5 categories${before ? ' · previous ' + values[3] : ''}`;
    } },
    series: [{ type: 'heatmap', data: cells, itemStyle: { borderWidth: 1, borderColor: colors.background } }],
  };
};
