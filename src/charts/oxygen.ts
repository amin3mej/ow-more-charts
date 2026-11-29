import { daily, type Chart } from '../chart.ts';
import { renderLine } from '../render.ts';

export default {
  id: 'oxygen',
  title: 'Blood oxygen',
  description: 'Daily average oxygen saturation from recovery summaries.',
  group: 'Recovery',
  alsoIn: ['Body'],
  showStats: true,
  order: 160,
  fetch: ['recovery'],
  transform: (data, query) => daily(data.recovery, query, [
    { label: 'SpO₂', read: row => row.avg_spo2_percent },
  ], '%'),
  render: renderLine,
} satisfies Chart;
