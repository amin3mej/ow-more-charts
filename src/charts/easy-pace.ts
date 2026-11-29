import { type Chart, type Plot } from '../chart.ts';
import { dates, shift } from '../data.ts';
import { median, pace, positive, runs, settings } from '../training.ts';

export default {
  id: 'easy-pace', title: 'Pace in the easy HR band',
  description: 'Rolling 28-day median pace of runs whose average heart rate is in the configured band.',
  group: 'Workouts', personal: true, half: true, order: 303, fetch: ['workouts'], lookback: 27,
  transform(data, query) {
    const [low, high] = settings(query).easyHrBpm;
    const qualifying = runs(data, query).flatMap(({ workout, day }) => {
      const hr = workout.avg_heart_rate_bpm;
      const speed = pace(workout);
      return positive(hr) && hr >= low && hr <= high && speed !== null ? [{ day, pace: speed }] : [];
    });
    const rows = dates(query).map(label => {
      const observed = qualifying.filter(run => run.day === label).map(run => run.pace);
      const recent = qualifying.filter(run => run.day >= shift(label, -27) && run.day <= label).map(run => run.pace);
      return { label, values: [median(observed), median(recent)] };
    });
    const [last, prior] = rows.filter(row => row.values[0] !== null).slice(-2).reverse();
    const status: Plot['status'] = !last || !prior ? { tone: 'neutral', text: 'Needs two dates with qualifying runs' }
      : last.values[1]! <= prior.values[1]! ? { tone: 'green', text: 'Rolling median pace held or improved' }
      : { tone: 'amber', text: 'Rolling median pace was slower on the latest qualifying day' };
    return { unit: 's/km', names: ['Daily median pace', '28-day median pace'], pointColumns: [0], rows, status,
      missing: last ? [] : [`Runs with pace and average HR in ${low}–${high} bpm`] };
  },
} satisfies Chart;
