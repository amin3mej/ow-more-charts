import { number, sum, weekly, type Chart } from '../chart.ts';
import { localDay } from '../data.ts';

export default {
  id: 'zone-two', title: 'Weekly zone 2 minutes',
  description: 'Time in each provider’s reported workout zone 2. Zone definitions can vary.',
  group: 'Workouts', order: 315, fetch: ['workouts'],
  transform(data, query) {
    const rows = weekly(data.workouts, query, workout => {
      const seconds = sum(workout.hr_zones?.zones.filter(zone => zone.zone === 2).map(zone => number(zone.seconds)) ?? []);
      return seconds === null ? null : seconds / 60;
    }, localDay);
    return { unit: 'min', names: ['Reported zone 2'], rows,
      missing: rows.some(row => row.values[0] !== null) ? [] : ['Workout time in provider-reported zone 2'] };
  },
} satisfies Chart;
