import { daily, type Chart } from '../chart.ts';
import { renderBars } from '../render.ts';

export default {
  id: 'sleep-stages',
  title: 'Sleep stages',
  description: 'Recorded light, deep, REM and awake time each night.',
  group: 'Sleep',
  order: 70,
  fetch: ['sleep'],
  transform: (data, query) => ({
    ...daily(data.sleep, query, [
      { label: 'Light', read: row => row.stages?.light_minutes },
      { label: 'Deep', read: row => row.stages?.deep_minutes },
      { label: 'REM', read: row => row.stages?.rem_minutes },
      { label: 'Awake', read: row => row.stages?.awake_minutes },
    ], 'min'),
    stack: true,
  }),
  render: renderBars,
} satisfies Chart;
