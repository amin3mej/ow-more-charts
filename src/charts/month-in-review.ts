import { dayCoverage, mean, readingsByDay, sum, type Chart } from '../chart.ts';
import { bodyDay, completedEnd, dates, shift } from '../data.ts';
import { monthShift } from '../monthly-steps.ts';
import { positive, sessionsInRange, workoutDay } from '../training.ts';

export default {
  id: 'month-in-review', title: 'Month in review',
  description: 'Recorded totals and daily means for the latest selected month and the comparable part of the previous month.',
  group: 'Patterns', order: 192, fetch: ['activity', 'workouts', 'sleep', 'body'], lookback: 62, wide: true,
  transform(data, query) {
    const end = completedEnd(query);
    if (end < query.from) return { unit: '', names: [], rows: [], missing: ['Completed days'] };
    const month = end.slice(0, 7);
    const prior = monthShift(month, -1);
    const priorEnd = shift(month + '-01', -1);
    const matched = prior + end.slice(7);
    const compareEnd = end === shift(monthShift(month, 1) + '-01', -1) || matched > priorEnd ? priorEnd : matched;
    const steps = readingsByDay(data.activity, row => row.steps);
    const active = readingsByDay(data.activity, row => row.active_minutes);
    const sleep = readingsByDay(data.sleep, row => row.duration_minutes === null ? null : row.duration_minutes / 60);
    const weights = new Map(data.body.filter(row => row.type === 'weight' && positive(row.value))
      .map(row => [bodyDay(row), row.value]));
    const summarize = (to: string) => {
      const range = { ...query, from: to.slice(0, 7) + '-01', to };
      const days = dates(range);
      const daily = (values: Map<string, number | null>) => days.map(day => values.get(day) ?? null);
      const workouts = data.workouts.filter(row => {
        const day = workoutDay(row, range);
        return day >= range.from && day <= range.to;
      });
      const runs = sessionsInRange(data, range);
      const weighIns = daily(weights).filter(value => value !== null);
      const workoutDays = new Map(workouts.map(row => [workoutDay(row, range), true]));
      const runDays = new Map(runs.filter(({ workout }) => positive(workout.distance_meters)).map(({ day }) => [day, true]));
      const distance = sum(runs.map(({ workout }) => positive(workout.distance_meters) ? workout.distance_meters / 1000 : null));
      return {
        values: [mean(daily(steps)), sum(daily(active)), workouts.length || null, distance, mean(daily(sleep)),
          weighIns.length > 1 ? weighIns.at(-1)! - weighIns[0] : null],
        coverage: [dayCoverage('Steps', days, steps, true), dayCoverage('Active minutes', days, active),
          dayCoverage('Workouts', days, workoutDays), dayCoverage('Run distance', days, runDays),
          dayCoverage('Sleep', days, sleep, true), dayCoverage('Weight', days, weights)],
      };
    };
    const current = summarize(end);
    const previous = summarize(compareEnd);
    const names = ['Mean steps/day', 'Active minutes', 'Workouts', 'Recorded running km', 'Mean sleep hours', 'Weight change (kg)'];
    const rows = names.map((label, index) => {
      const a = current.values[index], b = previous.values[index];
      return { label, values: [a, b, a === null || b === null ? null : a - b] };
    });
    const format = (value: number | null, signed = false) => value === null ? '—'
      : (signed && value > 0 ? '+' : '') + value.toLocaleString(undefined, { maximumFractionDigits: 1 });
    return { unit: '', names: ['Current', 'Prior', 'Change'], rows, comparison: 'separate',
      coverage: [...current.coverage, ...previous.coverage.map(entry => ({ ...entry, label: 'Prior ' + entry.label }))],
      missing: current.values.some(value => value !== null) ? [] : ['Monthly readings'],
      table: { columns: ['Metric', 'Through ' + end, 'Through ' + compareEnd, 'Change'],
        rows: rows.map(row => [row.label, ...row.values.map((value, index) => format(value, index === 2))]) },
      notes: ['Weight change is last minus first recorded weight within each period. Workout and distance totals cover recorded sessions.'] };
  },
} satisfies Chart;
