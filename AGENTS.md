# Working on OW More Charts

- Read [the chart catalog](docs/charts.md) before changing a metric. Confirm new fields, query options, units and coverage against the linked Open Wearables snapshot or a newer explicitly documented target.
- Add chart definitions under `src/charts/`. Keep transforms pure. Preserve explicit zeros and missing values, and document time-zone and provider selection assumptions.
- Treat the adapter as the boundary for upstream requests and field allowlists. Keep API keys, deployment URLs, device identifiers, and real health data out of source, fixtures, screenshots, and logs.
- Update hand-checked transform tests and the chart catalog with each new chart. Run `npm test`, `npm run typecheck`, `npm run lint`, `npm run build`, and `npm run smoke` for interactions.
- Keep the dashboard independent of Open Wearables portal internals and of any personal-scores add-on.
