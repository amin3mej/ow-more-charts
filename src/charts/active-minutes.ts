import { daily, type Chart } from '../chart.ts';
import { renderBars } from '../render.ts';

export default {
  id: 'active-minutes',
  title: 'Active minutes',
  description: 'Daily movement minutes reported by Open Wearables.',
  group: 'Activity',
  order: 20,
  fetch: ['activity'],
  transform: (data, query) => daily(data.activity, query, [
    { label: 'Active minutes', read: row => row.active_minutes },
  ], 'min'),
  render: renderBars,
} satisfies Chart;
