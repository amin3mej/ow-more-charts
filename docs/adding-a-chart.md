# Add a chart in 10 minutes

Create a file under `src/charts/`. The apply script automatically registers each file. List the shared datasets under `fetch`. Set `lookback` when a chart needs history outside the selected range. Verify any new API field before adding it to the adapter.

```ts
import { daily, type Chart } from '../chart.ts';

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
} satisfies Chart;
```

Return a unit, series names, dated rows and the missing metrics. Measured zero stays zero, missing values stay `null`. Use `pointColumns` for sparse series without a connecting line, `guides` for fixed thresholds, and `showStats` for latest/low/high/day-count summaries. For status cards add `personal`, `half`, or both, and return a status justified by observed data.

Add a hand-checked fixture and document the formula in the catalog. Reapply the overlay before building the pinned frontend to update the registry. Run the root checks and native portal smoke test.
