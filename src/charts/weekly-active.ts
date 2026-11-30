import { groupedDaily, readingsByDay, sum, type Chart } from '../chart.ts';
import { monday } from '../training.ts';

export default {
  id: 'weekly-active', title: 'Weekly active minutes',
  description: 'Reported activity minutes summed by Monday–Sunday week with a 150-minute reference.',
  group: 'Activity', order: 314, fetch: ['activity'],
  transform(data, query) {
    const plot = groupedDaily(readingsByDay(data.activity, row => row.active_minutes), query, monday, 'Active minutes', 'min', sum);
    const equivalent = groupedDaily(readingsByDay(data.activity, row => {
      const { moderate, vigorous } = row.intensity_minutes ?? {};
      return moderate != null && vigorous != null ? moderate + 2 * vigorous : null;
    }), query, monday, 'Moderate-equivalent minutes', 'min', sum);
    return { ...plot,
      names: [...plot.names, ...equivalent.names],
      rows: plot.rows.map((row, index) => ({ ...row, values: [...row.values, ...equivalent.rows[index].values] })),
      coverage: [
        ...(plot.coverage ?? []).map(entry => ({ ...entry, label: entry.label + ' active' })),
        ...(equivalent.coverage ?? []).map(entry => ({ ...entry, label: entry.label + ' intensity' })),
      ], missing: [...plot.missing, ...equivalent.missing],
      guides: [{ label: '150 min moderate equivalent', value: 150 }], zero: true,
      notes: ['Compare the guideline with moderate minutes plus twice vigorous minutes. Reported active minutes may use different thresholds.'],
    };
  },
} satisfies Chart;
