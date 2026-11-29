import type { Plot } from './chart.ts';

export function save(url: string, filename: string) {
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.click();
}

export function csv(plot: Plot, before?: Plot) {
  const safe = (value: string) => /^[\s]*[=+@-]/.test(value) ? "'" + value : value;
  const quoted = (value: string | number | null) => value === null ? '' :
    typeof value === 'number' ? String(value) : '"' + safe(value).replaceAll('"', '""') + '"';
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
