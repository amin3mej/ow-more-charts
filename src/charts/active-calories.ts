import { daily, type Chart } from '../chart.ts';
import { renderBars } from '../render.ts';

export default {
  id: 'active-calories',
  title: 'Active energy',
  description: 'Daily energy spent on activity.',
  group: 'Activity',
  order: 30,
  fetch: ['activity'],
  transform: (data, query) => daily(data.activity, query, [
    { label: 'Active energy', read: row => row.active_calories_kcal },
  ], 'kcal'),
  render: renderBars,
} satisfies Chart;
