import { dailyBody, type Chart } from '../chart.ts';

export default {
  id: 'body-fat',
  title: 'Body fat',
  description: 'Body fat percentage recorded by a scale or another compatible source.',
  group: 'Body',
  personal: true,
  packOrder: 307.5,
  showStats: true,
  order: 35,
  fetch: ['body'],
  transform: (data, query) => ({
    ...dailyBody(data, query, 'body_fat_percentage', 'Body fat', '%'),
    pointColumns: [0],
  }),
} satisfies Chart;
