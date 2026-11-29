import { number, sum, type Chart, type Plot } from '../chart.ts';
import { shift } from '../data.ts';
import { monday, positive, runs, settings, weeklyRows } from '../training.ts';

export default {
  id: 'running-plan', title: 'Weekly running distance vs plan',
  description: 'Monday–Sunday running totals, planned distance and a cap based on the prior week.',
  group: 'Workouts', personal: true, half: true, order: 301, fetch: ['workouts'], lookback: 13,
  transform(data, query) {
    const config = settings(query);
    const totals = new Map<string, number[]>();
    const incomplete = new Set<string>();
    for (const { workout, day } of runs(data, query)) {
      const key = monday(day);
      const metres = number(workout.distance_meters);
      if (metres === null || metres < 0) {
        incomplete.add(key);
        continue;
      }
      const values = totals.get(key) ?? [];
      values.push(metres / 1000);
      totals.set(key, values);
    }
    const complete = (week: string) => {
      const sunday = shift(week, 6);
      return sunday <= query.to && (!query.today || sunday < query.today);
    };
    const plan = new Map(config.weeklyPlan.map(row => [row.date, row.km]));
    const rows = weeklyRows(query, week => {
      const priorWeek = shift(week, -7);
      const prior = incomplete.has(priorWeek) ? null : sum(totals.get(priorWeek) ?? []);
      const distance = sum(totals.get(week) ?? []);
      const ramp = positive(prior) && distance !== null ? (distance / prior - 1) * 100 : null;
      const over = ramp !== null && ramp > config.weeklyRampLimit * 100 + 1e-8;
      const settled = complete(week) && !incomplete.has(week);
      return [distance, plan.get(week) ?? null, positive(prior) ? prior * (1 + config.weeklyRampLimit) : null,
        settled || over ? ramp : null, over ? 1 : settled && ramp !== null ? 0 : null];
    });
    const last = rows.filter(row => complete(row.label)).at(-1);
    const current = rows.at(-1);
    const status: Plot['status'] = current?.values[4] === 1 && !complete(current.label)
      ? { tone: 'red', text: 'This partial week has already exceeded the ramp cap' }
      : !last || last.values[3] == null ? { tone: 'neutral', text: 'Needs two complete weeks with recorded runs' }
      : last.values[4] === 1 ? { tone: 'red', text: 'Latest complete week exceeded the ramp cap' }
      : last.values[1] !== null && last.values[0]! < last.values[1] ? { tone: 'amber', text: 'Under plan in the latest complete week' }
      : { tone: last.values[1] === null ? 'amber' : 'green', text: last.values[1] === null ? 'Within ramp cap · no plan for this week' : 'Plan met within ramp cap' };
    return { unit: 'km', names: ['Running distance', 'Weekly plan', 'Ramp cap', 'Ramp (%)', 'Above cap (1=yes)'],
      lineColumns: [1, 2], hiddenColumns: [3, 4], rows, status,
      missing: !rows.some(row => row.values[0] !== null) ? ['Running workouts with recorded distance']
        : rows.some(row => incomplete.has(row.label) || incomplete.has(shift(row.label, -7))) ? ['Distance for one or more runs'] : [] };
  },
} satisfies Chart;
