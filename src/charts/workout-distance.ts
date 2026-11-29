import { number, weekly, type Chart } from '../chart.ts';
import { localDay } from '../data.ts';
import { renderBars } from '../render.ts';

export default {
  id: 'workout-distance',
  title: 'Weekly workout distance',
  description: 'Total recorded distance across workouts each week.',
  group: 'Workouts',
  order: 110,
  fetch: ['workouts'],
  transform(data, query) {
    const rows = weekly(data.workouts, query, workout => {
      const value = number(workout.distance_meters);
      return value === null ? null : value / 1000;
    }, localDay);
    return { unit: 'km', names: ['Workout distance'], rows, zero: true,
      missing: rows.every(row => row.values[0] === null) ? ['Workout distance'] : [] };
  },
  render: renderBars,
} satisfies Chart;
