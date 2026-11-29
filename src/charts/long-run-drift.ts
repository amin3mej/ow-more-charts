import { mean, type Chart, type Plot } from '../chart.ts';
import { dates } from '../data.ts';
import { drift, longRun, sessionsInRange, settings } from '../training.ts';

export default {
  id: 'long-run-drift', title: 'Heart-rate drift on long runs',
  description: 'Second-half average HR divided by first-half average HR, minus one, for steady-paced runs with complete lap data.',
  group: 'Workouts', personal: true, half: true, order: 304, fetch: ['workouts'],
  transform(data, query) {
    const config = settings(query);
    const values = new Map<string, number[]>();
    const long = sessionsInRange(data, query).filter(run => longRun(run.workout, query));
    for (const { day, workout } of long) {
      const result = drift(workout, config.steadyPaceTolerance);
      if (result === null) continue;
      values.set(day, [...(values.get(day) ?? []), result * 100]);
    }
    const rows = dates(query).map(label => ({ label, values: [mean(values.get(label) ?? [])] }));
    const latest = long.at(-1);
    const last = latest && drift(latest.workout, config.steadyPaceTolerance);
    const status: Plot['status'] = last == null ? { tone: 'neutral', text: 'Latest long run needs complete steady-paced HR laps' }
      : last < config.driftLimit - 1e-8 ? { tone: 'green', text: 'Latest split was below the configured drift threshold' }
      : { tone: 'red', text: 'Latest split reached the configured drift threshold' };
    return { unit: '%', names: ['Heart-rate drift'], rows, pointColumns: [0], status,
      guides: [{ label: 'Drift threshold', value: config.driftLimit * 100 }],
      missing: values.size ? [] : ['Long runs with non-overlapping HR and distance laps covering both halves at steady pace'] };
  },
} satisfies Chart;
