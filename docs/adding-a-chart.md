# Add a chart in 10 minutes

1. Create a kebab-case file under `src/charts/`. Use the template below and choose a unique ID. The registry discovers it automatically. The `order` value sets the default position for a new layout.
2. Choose the dataset in `fetch` and list any extra trailing history as `lookback` in days. Shared fetching lives in the adapter. If your chart needs a new API field, verify the pinned OpenAPI and extend the adapter and synthetic fixture first.
3. Return a unit, series names, ordered rows and the missing metrics. Keep unavailable values as `null` and preserve measured zeroes. Use the daily helper for date-aligned series. For daily single-series cards, `showStats: true` adds latest, low, high and recorded days. Use `alsoIn: ['Body']` when a chart belongs to its primary group and to the Body view. The dashboard passes the same transform the selected range and the prior range separately.
4. Pick `renderLine`, `renderBars`, `renderScatter` or `renderHeat` when it fits. A chart can also return its own ECharts option through `render`. Chart definitions contain no browser configuration or credentials.

```ts
import { daily, type Chart } from '../chart.ts';
import { renderBars } from '../render.ts';

export default {
  id: 'example-active-time',
  title: 'Example active time',
  description: 'Movement minutes per day.',
  group: 'Activity',
  order: 35,
  fetch: ['activity'],
  transform: (data, query) => daily(data.activity, query, [
    { label: 'Active minutes', read: row => row.active_minutes },
  ], 'min'),
  render: renderBars,
} satisfies Chart;
```

Add hand-calculated output for the new chart to `test/charts.test.ts` and describe its inputs, formula and limits in [the chart catalog](charts.md). Run `npm test`, `npm run typecheck`, `npm run lint`, and `npm run build`. Start the demo to check the card at desktop and phone widths, comparison, and both exports.
