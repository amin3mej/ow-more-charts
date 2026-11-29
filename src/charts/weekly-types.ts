import { type Chart } from '../chart.ts';
import { monday, weeklyRows, workoutDay } from '../training.ts';

export default {
  id: 'weekly-types', title: 'Weekly workouts by type',
  description: 'Count of recorded sessions grouped by normalized workout type.',
  group: 'Workouts', order: 316, fetch: ['workouts'],
  transform(data, query) {
    const sessions = data.workouts.map(workout => ({ type: workout.type, day: workoutDay(workout, query) }))
      .filter(row => row.type && row.day >= query.from && row.day <= query.to);
    const types = [...new Set(sessions.map(row => row.type!))].sort();
    const rows = weeklyRows(query, week => {
      const events = sessions.filter(row => monday(row.day) === week);
      return types.map(type => events.length ? events.filter(row => row.type === type).length : null);
    });
    return { unit: 'sessions', names: types.map(type => type.replaceAll('_', ' ')), rows, stack: true,
      comparison: 'separate', missing: sessions.length ? [] : ['Workouts with normalized types'] };
  },
} satisfies Chart;
