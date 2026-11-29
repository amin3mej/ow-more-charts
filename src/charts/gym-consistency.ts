import type { Chart } from '../chart.ts';
import { monday, weeklyRows } from '../training.ts';

export default {
  id: 'gym-consistency', title: 'Gym consistency',
  description: 'Weekly workouts from the optional normalized Hevy export.',
  group: 'Workouts', personal: true, order: 311, fetch: ['gym'],
  transform(data, query) {
    const sessions = data.gym.filter(row => row.date >= query.from && row.date <= query.to);
    const rows = weeklyRows(query, week => [sessions.length ? sessions.filter(row => monday(row.date) === week).length : null]);
    return { unit: 'sessions', names: ['Gym sessions'], rows,
      missing: sessions.length ? [] : ['Workout dates from the optional normalized Hevy source'] };
  },
} satisfies Chart;
