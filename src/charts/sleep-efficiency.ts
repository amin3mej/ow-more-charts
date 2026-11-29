import { daily, type Chart } from '../chart.ts';
import { renderLine } from '../render.ts';

export default {
  id: 'sleep-efficiency',
  title: 'Sleep efficiency',
  description: 'Percentage of time in bed spent asleep, as reported by Open Wearables.',
  group: 'Sleep',
  order: 90,
  fetch: ['sleep'],
  transform: (data, query) => daily(data.sleep, query, [
    { label: 'Sleep efficiency', read: row => row.efficiency_percent },
  ], '%'),
  render: renderLine,
} satisfies Chart;
