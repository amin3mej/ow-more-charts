import { dailyBody, type Chart } from '../chart.ts';
import { renderLine } from '../render.ts';

export default {
  id: 'body-fat',
  title: 'Body fat',
  description: 'Body fat percentage recorded by a scale or another compatible source.',
  group: 'Body',
  showStats: true,
  order: 169,
  fetch: ['body'],
  transform: (data, query) => dailyBody(data, query, 'body_fat_percentage', 'Body fat', '%'),
  render: renderLine,
} satisfies Chart;
