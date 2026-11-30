import { calendarBuckets, dayCoverage, type Chart } from '../chart.ts';
import { median, pace, sessionsInRange } from '../training.ts';

export default {
  id: 'monthly-running-pace', title: 'Running pace by month',
  description: 'Median recorded session pace for running, trail running and treadmill, in minutes per kilometre.',
  group: 'Workouts', order: 320, fetch: ['workouts'],
  transform(data, query) {
    const runs = sessionsInRange(data, query).flatMap(({ day, workout }) => {
      const seconds = pace(workout);
      return seconds === null ? [] : [{ day, minutes: seconds / 60 }];
    });
    const covered = new Map(runs.map(run => [run.day, true]));
    const groups = [...calendarBuckets(query, day => day.slice(0, 7))];
    const rows = groups.map(([label]) => ({ label,
      values: [median(runs.filter(run => run.day.startsWith(label)).map(run => run.minutes))] }));
    return { unit: 'min/km', names: ['Median pace'], rows,
      missing: runs.length ? [] : ['Running pace or duration and distance'],
      coverage: groups.map(([label, days]) => dayCoverage(label, days, covered)),
      notes: ['Uses reported pace when available, then workout duration divided by distance.'] };
  },
} satisfies Chart;
