import type { EChartsType } from 'echarts/core';
import type { Colors, Plot } from './chart.ts';

export function save(url: string, filename: string) {
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.click();
}

export function csv(plot: Plot, before?: Plot) {
  const quoted = (value: string | number | null) => value === null ? '' :
    typeof value === 'number' ? String(value) : '"' + value.replaceAll('"', '""') + '"';
  const names = [...new Set([...plot.names, ...(before?.names ?? [])])];
  const rows = (data: Plot, period: string) => data.rows.map(row => [
    period, row.label, ...names.map(name => row.values[data.names.indexOf(name)] ?? null),
  ]);
  return [['Period', 'Date or bucket', ...names], ...rows(plot, 'Selected'), ...(before ? rows(before, 'Previous') : [])]
    .map(row => row.map(quoted).join(',')).join('\r\n') + '\r\n';
}

export function exportCsv(id: string, plot: Plot, before?: Plot) {
  const url = URL.createObjectURL(new Blob([csv(plot, before)], { type: 'text/csv;charset=utf-8' }));
  save(url, id + '.csv');
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function exportPng(chart: EChartsType, id: string, title: string, subtitle: string, colors: Colors, previousLabel?: string, previous?: EChartsType) {
  const plot = chart.renderToCanvas({ pixelRatio: 2, backgroundColor: colors.background });
  const prior = previous?.renderToCanvas({ pixelRatio: 2, backgroundColor: colors.background });
  const canvas = document.createElement('canvas');
  canvas.width = plot.width;
  canvas.height = plot.height + 118 + (prior ? prior.height + 46 : 0);
  const context = canvas.getContext('2d');
  if (!context) return;
  context.fillStyle = colors.background;
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.fillStyle = colors.ink;
  context.font = 'bold 32px system-ui';
  context.fillText(title, 24, 51, canvas.width - 48);
  context.fillStyle = colors.muted;
  context.font = '22px system-ui';
  context.fillText(subtitle + (previousLabel && !prior ? ` · previous ${previousLabel}` : ''), 24, 90, canvas.width - 48);
  context.drawImage(plot, 0, 118);
  if (prior) {
    context.fillText('Previous period · ' + previousLabel, 24, plot.height + 151, canvas.width - 48);
    context.drawImage(prior, 0, plot.height + 164);
  }
  save(canvas.toDataURL('image/png'), id + '.png');
}
