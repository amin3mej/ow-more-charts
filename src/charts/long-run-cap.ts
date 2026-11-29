import { number, type Chart, type Plot } from '../chart.ts';
import { dates, shift } from '../data.ts';
import { longRun, positive, runs, settings } from '../training.ts';

export default {
  id: 'long-run-cap', title: 'Long-run distance and cap',
  description: 'Long runs and planned milestones, with a cap based on the longest run in the preceding 21 days.',
  group: 'Workouts', personal: true, half: true, order: 302, fetch: ['workouts'], lookback: 21,
  transform(data, query) {
    const config = settings(query);
    const history = runs(data, query);
    const targets = new Map(config.longRunTargets.map(row => [row.date, row.km]));
    const daily = new Map<string, number>();
    for (const { workout, day } of history) {
      if (longRun(workout, query)) daily.set(day, Math.max(daily.get(day) ?? 0, workout.distance_meters! / 1000));
    }
    const upcoming = config.longRunTargets.filter(target => target.date > query.to && target.date <= shift(query.to, 90))
      .map(target => target.date).sort();
    const rows = dates(query).map(label => {
      const prior = history.filter(run => run.day >= shift(label, -21) && run.day < label)
        .map(run => number(run.workout.distance_meters));
      const longest = prior.every((metres): metres is number => metres !== null && metres >= 0) ? Math.max(0, ...prior) : null;
      return { label, values: [daily.get(label) ?? null, positive(longest) ? longest / 1000 * (1 + config.weeklyRampLimit) : null,
        targets.get(label) ?? null] };
    });
    rows.push(...upcoming.map(label => ({ label, values: [null, null, targets.get(label)!] })));
    const last = rows.filter(row => row.values[0] !== null).at(-1);
    const status: Plot['status'] = !last || last.values[1] === null ? { tone: 'neutral', text: 'Needs a long run and preceding distance history' }
      : last.values[0]! > last.values[1] + 1e-8 ? { tone: 'red', text: 'Latest long run exceeded its cap' }
      : last.values[2] !== null && last.values[0]! < last.values[2] ? { tone: 'amber', text: 'Within cap · below the target on that date' }
      : { tone: 'green', text: 'Latest long run was within its cap' };
    return { unit: 'km', names: ['Longest run that day', 'Distance cap', 'Dated target'], pointColumns: [0, 2], comparison: 'separate', rows, status,
      missing: last ? [] : ['Runs meeting the configured long-run distance'] };
  },
} satisfies Chart;
