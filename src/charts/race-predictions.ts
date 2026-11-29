import { type Chart } from '../chart.ts';
import { positive, taggedRuns } from '../training.ts';

const distances = [21097.5, 42195, 50000];

export default {
  id: 'race-predictions', title: 'Race and test results',
  description: 'Elapsed time and Riegel projections for dates you tag as a race or test.',
  group: 'Workouts', personal: true, order: 310, fetch: ['workouts'],
  transform(data, query) {
    const rows = taggedRuns(data, query).flatMap(({ day, workout }) => {
      const metres = workout.distance_meters;
      const elapsed = workout.end_time ? (Date.parse(workout.end_time) - Date.parse(workout.start_time)) / 1000 : null;
      if (!positive(metres) || !positive(elapsed)) return [];
      const minutes = elapsed / 60;
      return [{ label: day, values: [minutes, ...distances.map(target => minutes * (target / metres) ** 1.06), metres / 1000] }];
    });
    return { unit: 'min', names: ['Result time', 'Half marathon', 'Marathon', '50 km', 'Result distance (km)'],
      rows, pointColumns: [0, 1, 2, 3], hiddenColumns: [4], missing: rows.length ? [] :
        ['Configured race/test dates with exactly one run and recorded distance and elapsed time'] };
  },
} satisfies Chart;
