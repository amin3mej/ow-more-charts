import { dailyBody, mean, type Chart } from '../chart.ts';
import { bodyDay } from '../data.ts';
import { settings } from '../training.ts';

export default {
  id: 'weight-goals', title: 'Weight trend and goals',
  description: 'Observed weights and a mean of the last seven recorded weights, plotted only on reading dates.',
  group: 'Body', personal: true, order: 307, fetch: ['body'], lookback: 366,
  transform(data, query) {
    const byDay = new Map(data.body.filter(row => row.type === 'weight' && Number.isFinite(row.value))
      .map(row => [bodyDay(row), row.value]));
    const weights = [...byDay].filter(([day]) => day <= query.to)
      .map(([day, value]) => ({ day, value })).sort((a, b) => a.day.localeCompare(b.day));
    const plot = dailyBody(data, query, 'weight', 'Weight', 'kg');
    const averages = new Map(weights.map((row, i) => [row.day, i < 6 ? null : mean(weights.slice(i - 6, i + 1).map(item => item.value))]));
    plot.names.push('7-reading mean');
    plot.pointColumns = [0, 1];
    plot.guides = settings(query).weightGoalsKg.map(value => ({ label: `Goal ${value} kg`, value }));
    for (const row of plot.rows) row.values.push(row.values[0] === null ? null : averages.get(row.label) ?? null);
    return plot;
  },
} satisfies Chart;
