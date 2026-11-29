import type { Chart } from '../chart.ts';
import { dates } from '../data.ts';

export default {
  id: 'gym-top-set', title: 'Gym top-set volume by lift',
  description: 'Largest working-set weight × reps for each lift and logged date.',
  group: 'Workouts', personal: true, order: 312, fetch: ['gym'],
  transform(data, query) {
    const sessions = data.gym.filter(row => row.date >= query.from && row.date <= query.to);
    const lifts = [...new Set(sessions.flatMap(row => row.sets.map(set => set.lift)))].sort();
    const rows = dates(query).map(label => ({
      label, values: lifts.map(lift => {
        const values = sessions.filter(row => row.date === label).flatMap(row => row.sets.filter(set => set.lift === lift)
          .map(set => set.kg * set.reps));
        return values.length ? Math.max(...values) : null;
      }),
    }));
    return { unit: 'kg × reps', names: lifts, pointColumns: lifts.map((_, i) => i),
      rows, comparison: 'separate', missing: lifts.length ? [] : ['Weighted working sets, exercise names and reps from the optional Hevy source'] };
  },
} satisfies Chart;
