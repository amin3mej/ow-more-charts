import type { Chart } from './chart.ts';

export const charts = Object.values(import.meta.glob<{ default: Chart }>(
  './charts/*.ts', { eager: true },
)).map(module => module.default).sort((a, b) => a.order - b.order || a.title.localeCompare(b.title));

if (new Set(charts.map(chart => chart.id)).size !== charts.length) throw new Error('Duplicate chart id.');
