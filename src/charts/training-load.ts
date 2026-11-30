import { type Chart, type Plot } from '../chart.ts';
import { dates, shift } from '../data.ts';
import { positive, settings, workoutDay } from '../training.ts';

export default {
  id: 'training-load', title: 'Acute to chronic training load',
  description: 'Ratio of 7-day to 28-day average daily load, using session minutes × average HR / configured max HR.',
  group: 'Workouts', personal: true, order: 308, fetch: ['workouts'], lookback: 27,
  transform(data, query) {
    const { maxHrBpm, loadBand: [low, high] } = settings(query);
    const sessions = data.workouts.map(workout => ({ workout, day: workoutDay(workout, query) }));
    const rows = dates(query).map(label => {
      const window = sessions.filter(item => item.day >= shift(label, -27) && item.day <= label);
      const hasEarlierLoad = window.some(item => item.day < shift(label, -6));
      let acute = 0;
      let chronic = 0;
      const hasRecentLoad = window.some(item => item.day >= shift(label, -6));
      let usable = maxHrBpm !== null && hasEarlierLoad && hasRecentLoad;
      for (const { day, workout } of window) {
        if (!positive(workout.duration_seconds) || !positive(workout.avg_heart_rate_bpm) || !maxHrBpm ||
          workout.avg_heart_rate_bpm > maxHrBpm) {
          usable = false;
          continue;
        }
        const load = workout.duration_seconds / 60 * (workout.avg_heart_rate_bpm / maxHrBpm);
        chronic += load;
        if (day >= shift(label, -6)) acute += load;
      }
      return { label, values: [usable && chronic > 0 ? (acute / 7) / (chronic / 28) : null] };
    });
    const last = rows.at(-1)?.values[0];
    const status: Plot['status'] = last == null ? { tone: 'neutral', text: 'Needs configured max HR and workout HR coverage' }
      : last < low || last > high ? { tone: 'amber', text: 'Outside the configured load band' }
      : { tone: 'green', text: 'Within the configured load band' };
    return { unit: 'ratio', notes: ['Uses only recorded sessions per calendar window. Both parts of the calculation need recorded workouts.'], names: ['Load ratio'], rows, status,
      guides: [{ label: 'Lower guide', value: low }, { label: 'Upper guide', value: high }],
      missing: rows.some(row => row.values[0] !== null) ? [] : [
        maxHrBpm === null ? 'Configured max HR' : 'Workout duration and average HR across the load windows',
      ] };
  },
} satisfies Chart;
