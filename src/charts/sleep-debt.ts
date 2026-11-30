import { dayCoverage, readingsByDay, type Chart } from '../chart.ts';
import { dates } from '../data.ts';
import { settings } from '../training.ts';

export default {
  id: 'sleep-debt', title: 'Sleep debt against personal need',
  description: 'Running shortfall from configured nightly sleep need, starting at zero for the selected period.',
  group: 'Sleep', order: 316, fetch: ['sleep'],
  transform(data, query) {
    const need = settings(query).sleepNeedHours;
    const values = readingsByDay(data.sleep, row => row.duration_minutes);
    const days = dates(query);
    let balance = 0;
    const rows = days.map(label => {
      const minutes = values.get(label);
      if (need == null || minutes == null) return { label, values: [null] };
      balance += need - minutes / 60;
      return { label, values: [balance] };
    });
    return { unit: 'h', names: ['Net sleep debt'], rows,
      coverage: [dayCoverage('Sleep duration', days, values)],
      notes: ['Recorded nights only. Sleep above the configured need offsets the running shortfall.'],
      guides: [{ label: 'At need', value: 0 }],
      missing: need == null ? ['Configured nightly sleep need'] : rows.some(row => row.values[0] !== null) ? [] : ['Sleep duration'] };
  },
} satisfies Chart;
