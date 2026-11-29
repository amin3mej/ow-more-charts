import { sum, type Chart, type Plot } from '../chart.ts';
import { shift } from '../data.ts';
import { monday, positive, runs, settings, weeklyRows } from '../training.ts';

export default {
  id: 'running-plan', title: 'Weekly running distance vs plan',
  description: 'Monday–Sunday running totals, planned distance and a cap based on the prior week.',
  group: 'Workouts', personal: true, half: true, order: 301, fetch: ['workouts'], lookback: 13,
  transform(data, query) {
    const config = settings(query);
    const totals = new Map<string, number[]>();
    for (const { workout, day } of runs(data, query)) {
      if (!positive(workout.distance_meters)) continue;
      const key = monday(day);
      const values = totals.get(key) ?? [];
      values.push(workout.distance_meters / 1000);
      totals.set(key, values);
    }
    const plan = new Map(config.weeklyPlan.map(row => [row.date, row.km]));
    const rows = weeklyRows(query, week => {
      const prior = sum(totals.get(shift(week, -7)) ?? []);
      const distance = sum(totals.get(week) ?? []);
      const ramp = prior !== null && distance !== null ? (distance / prior - 1) * 100 : null;
      const over = ramp !== null && ramp > config.weeklyRampLimit * 100 + 1e-8;
      const complete = shift(week, 6) <= query.to;
      return [distance, plan.get(week) ?? null, prior === null ? null : prior * (1 + config.weeklyRampLimit),
        complete || over ? ramp : null, over ? 1 : complete && ramp !== null ? 0 : null];
    });
    const last = rows.filter(row => shift(row.label, 6) <= query.to && row.values[0] !== null).at(-1);
    const current = rows.at(-1);
    const status: Plot['status'] = current?.values[4] === 1 && shift(current.label, 6) > query.to
      ? { tone: 'red', text: 'This partial week has already exceeded the ramp cap' }
      : !last || last.values[3] == null ? { tone: 'neutral', text: 'Needs two complete weeks with recorded runs' }
      : last.values[4] === 1 ? { tone: 'red', text: 'Latest complete week exceeded the ramp cap' }
      : last.values[1] !== null && last.values[0]! < last.values[1] ? { tone: 'amber', text: 'Under plan in the latest complete week' }
      : { tone: last.values[1] === null ? 'amber' : 'green', text: last.values[1] === null ? 'Within ramp cap · no plan for this week' : 'Plan met within ramp cap' };
    return { unit: 'km', names: ['Running distance', 'Weekly plan', 'Ramp cap', 'Ramp (%)', 'Above cap (1=yes)'],
      lineColumns: [1, 2], hiddenColumns: [3, 4], rows, status,
      missing: rows.some(row => row.values[0] !== null) ? [] : ['Running workouts with recorded distance'] };
  },
} satisfies Chart;
