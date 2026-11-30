import { groupedDaily, readingsByDay, sum, type Chart } from '../chart.ts';
import { monday } from '../training.ts';

export default {
  id: 'weekly-steps', title: 'Steps per week',
  description: 'Recorded steps summed by Monday–Sunday week. Edge weeks cover the selected dates.',
  group: 'Activity', order: 191, fetch: ['activity'],
  transform: (data, query) => ({
    ...groupedDaily(readingsByDay(data.activity, row => row.steps), query, monday, 'Recorded steps', 'steps', sum),
    zero: true,
  }),
} satisfies Chart;
