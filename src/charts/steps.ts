import { daily, dayCoverage, mean, windowCoverage, windowValues, type Chart } from '../chart.ts';
import { dates } from '../data.ts';

export default {
  id: 'steps',
  title: 'Daily steps',
  description: 'Step counts with trailing 7-day and 30-day averages.',
  group: 'Activity',
  order: 10,
  soFar: true,
  fetch: ['activity'],
  lookback: 29,
  transform(data, query) {
    const plot = daily(data.activity, query, [{ label: 'Steps', read: row => row.steps }], 'steps');
    const steps = new Map(data.activity.map(row => [row.date, row.steps ?? null]));
    plot.lineColumns = [1, 2];
    plot.names.push('7-day average', '30-day average');
    for (const row of plot.rows) {
      row.values.push(mean(windowValues(steps, row.label, 7)), mean(windowValues(steps, row.label, 30)));
    }
    plot.coverage = [dayCoverage('Steps', dates(query), steps)];
    if (plot.rows.length) for (const days of [7, 30]) {
      plot.coverage.push(windowCoverage(`Last ${days}-day mean`, steps, query.to, days));
    }
    return plot;
  },
} satisfies Chart;
