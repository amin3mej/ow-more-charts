import { dayCoverage, workoutCoverage, type Chart } from '../chart.ts';
import { dates, length, shift } from '../data.ts';

export default {
  id: 'training-streaks', title: 'Training streaks and gaps',
  description: 'Consecutive days with recorded workouts and days without a workout between recorded sessions.',
  group: 'Workouts', order: 322, fetch: ['workouts'],
  transform(data, query) {
    const observed = workoutCoverage(data, query);
    const days = dates(query);
    const byDay = new Map<string, boolean>(observed.map(day => [day, true]));
    let streak = 0;
    let last: string | undefined;
    const rows = days.map(label => {
      if (!byDay.has(label)) {
        streak = 0;
        return { label, values: [null, null] };
      }
      const gap = last ? length({ from: shift(last, 1), to: shift(label, -1) }) : null;
      last = label;
      return { label, values: [++streak, gap] };
    });
    return { unit: 'days', names: ['Recorded training streak', 'Gap ending on this day'], rows,
      pointColumns: [0, 1], zero: true, coverage: [dayCoverage('Recorded workouts', days, byDay)],
      notes: ['A day without a recorded session could be rest or missing data. Edge gaps are unknown.'],
      missing: observed.length ? [] : ['Recorded workouts'] };
  },
} satisfies Chart;
