# Working on OW More Charts

- Confirm metrics, query options, units, and provider coverage against Open Wearables 0.11.0 at `183e8cc4`.
- Put chart definitions in `src/charts/`. Keep transforms pure and preserve gaps and measured zeros. Add a hand-checked fixture and update the chart catalog.
- Reuse the pinned portal's chart, theme, typography, filter, card, and empty-state components. Keep the theme and chart primitives shared with the upstream portal. The overlay must compose with another tab inserted near Body.
- Keep real health data, deployment addresses, user identifiers, targets, source files, and credentials out of tracked files. Use an ignored private configuration.
- Run `npm test`, `npm run typecheck`, and `npm run lint`, then check and build the applied portal and run `npm run smoke:portal`.
