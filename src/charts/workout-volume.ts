import { number, weekly, type Chart } from '../chart.ts';
import { localDay } from '../data.ts';
import { renderBars } from '../render.ts';

export default {
  id: 'workout-volume',
  title: 'Weekly workout time',
  description: 'Total recorded workout time per calendar week.',
  group: 'Workouts',
  order: 100,
  fetch: ['workouts'],
  transform(data, query) {
    const rows = weekly(data.workouts, query, workout => {
      const value = number(workout.duration_seconds);
      return value === null ? null : value / 60;
    }, localDay);
    return { unit: 'min', names: ['Workout duration'], rows, zero: true,
      missing: rows.every(row => row.values[0] === null) ? ['Workout duration'] : [] };
  },
  render: renderBars,
} satisfies Chart;
