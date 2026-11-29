import { number, type Chart } from '../chart.ts';
import { dates, shift } from '../data.ts';
import { longRun, sessionsInRange, settings, taggedRuns } from '../training.ts';

export default {
  id: 'pre-run-sleep', title: 'Sleep before long runs and races',
  description: 'Main sleep on the two wake dates leading into each long run or tagged result.',
  group: 'Sleep', personal: true, order: 309, fetch: ['sleep', 'workouts'], lookback: 1,
  transform(data, query) {
    const workoutDays = new Set([...sessionsInRange(data, query).filter(run => longRun(run.workout, query)),
      ...taggedRuns(data, query)].map(run => run.day));
    const sleep = new Map(data.sleep.map(row => [row.date, number(row.duration_minutes)]));
    const hours = (day: string) => {
      const value = sleep.get(day);
      return value == null ? null : value / 60;
    };
    const rows = dates(query).filter(day => workoutDays.has(day)).map(label => ({
      label, values: [hours(shift(label, -1)), hours(label)],
    }));
    const [low, high] = settings(query).sleepHours;
    return { unit: 'h', names: ['Two nights before', 'Night before'], rows,
      guides: [{ label: 'Sleep target low', value: low }, { label: 'Sleep target high', value: high }],
      missing: rows.some(row => row.values.some(value => value !== null)) ? []
        : [workoutDays.size ? 'Main sleep before qualifying runs' : 'Long runs or tagged race/test dates'] };
  },
} satisfies Chart;
