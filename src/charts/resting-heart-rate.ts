import { daily, type Chart } from '../chart.ts';
import { renderLine } from '../render.ts';

export default {
  id: 'resting-heart-rate',
  title: 'Resting heart rate',
  description: 'Daily resting pulse from the recovery summary.',
  group: 'Recovery',
  alsoIn: ['Body'],
  showStats: true,
  order: 40,
  fetch: ['recovery'],
  transform: (data, query) => daily(data.recovery, query, [
    { label: 'Resting heart rate', read: row => row.resting_heart_rate_bpm },
  ], 'bpm'),
  render: renderLine,
} satisfies Chart;
