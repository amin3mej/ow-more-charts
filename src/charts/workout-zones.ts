import { number, sum, type Chart } from '../chart.ts';
import { localDay } from '../data.ts';
import { renderBars } from '../render.ts';

export default {
  id: 'workout-zones',
  title: 'Workout heart rate zones',
  description: 'Minutes per reported zone for each workout. Zone thresholds can vary by provider.',
  group: 'Workouts',
  order: 120,
  fetch: ['workouts'],
  transform(data, query) {
    const workouts = data.workouts.map(workout => ({
      workout, day: localDay(workout.start_time, query.zone),
    })).filter(({ day }) => day >= query.from && day <= query.to)
      .sort((a, b) => Date.parse(a.workout.start_time) - Date.parse(b.workout.start_time));
    const zones = [...new Set(workouts.flatMap(({ workout }) => workout.hr_zones?.zones.map(zone => zone.zone) ?? []))]
      .sort((a, b) => a - b);
    const dayCounts = new Map<string, number>();
    const rows = workouts.map(({ workout, day }) => {
      const count = (dayCounts.get(day) ?? 0) + 1;
      dayCounts.set(day, count);
      return { label: count === 1 ? day : `${day} #${count}`, values: zones.map(zone => {
        const seconds = sum(workout.hr_zones?.zones.filter(item => item.zone === zone).map(item => number(item.seconds)) ?? []);
        return seconds === null ? null : seconds / 60;
      }) };
    });
    return { unit: 'min', names: zones.map(zone => 'Zone ' + zone), rows, stack: true, comparison: 'separate',
      missing: rows.some(row => row.values.some(value => value !== null)) ? [] : ['Workout heart rate zone durations (include=zones)'] };
  },
  render: renderBars,
} satisfies Chart;
