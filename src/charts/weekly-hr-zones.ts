import { calendarBuckets, dayCoverage, sum, type Chart } from '../chart.ts';
import { monday, workoutDay } from '../training.ts';

export default {
  id: 'weekly-hr-zones', title: 'Weekly workout heart-rate zones',
  description: 'Recorded workout minutes in each provider-reported zone, grouped by local Monday.',
  group: 'Workouts', order: 321, fetch: ['workouts'],
  transform(data, query) {
    const sessions = data.workouts.flatMap(workout => {
      const day = workoutDay(workout, query);
      if (day < query.from || day > query.to) return [];
      return [{ day, zones: (workout.hr_zones?.zones ?? []).filter(row =>
        Number.isInteger(row.zone) && row.zone >= 0 && Number.isFinite(row.seconds) && row.seconds >= 0) }];
    });
    const zones = [...new Set(sessions.flatMap(session => session.zones.map(row => row.zone)))].sort((a, b) => a - b);
    const covered = new Map(sessions.filter(session => session.zones.length).map(session => [session.day, true]));
    const groups = [...calendarBuckets(query, monday)];
    const rows = groups.map(([label]) => ({
      label, values: zones.map(zone => sum(sessions.filter(session => monday(session.day) === label)
        .flatMap(session => session.zones.filter(row => row.zone === zone).map(row => row.seconds / 60)))),
    }));
    return { unit: 'min', names: zones.map(zone => 'Zone ' + zone), rows, stack: true, zero: true,
      coverage: groups.map(([label, days]) => dayCoverage(label, days, covered)),
      missing: zones.length ? [] : ['Provider-reported heart-rate zones'],
      notes: ['Totals cover reported zone minutes. Zone definitions can differ by provider.'] };
  },
} satisfies Chart;
