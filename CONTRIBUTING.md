# Contributing

Open an issue for a proposed chart or API compatibility change. Link the upstream schema or implementation for each field, and describe its provider coverage and units.

Use Node.js 24 or later. Run `npm ci`, `npm run typecheck`, `npm run lint`, `npm test` and `npm run build`. For the browser smoke test, install Chromium via `npx playwright install chromium` or set `CHROME_BIN` to a Chrome executable, then run `npm run smoke`. Set `DEMO_SCREENSHOTS=docs/screenshots` to refresh the four synthetic screenshots during the smoke test.

Use synthetic data in issues, tests, screenshots, and example exports. Keep local configuration and identifiers out of the repository. See [add a chart in 10 minutes](docs/adding-a-chart.md) for the code template.
