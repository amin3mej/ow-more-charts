# OW More Charts

**More Charts** adds a native per-user tab to the self-hosted Open Wearables 0.11.0 developer portal, pinned to [183e8cc4](https://github.com/the-momentum/open-wearables/commit/183e8cc4). It reuses the portal's Svelte components, SVG charts, date filters, theme, typography, and developer session. Includes 53 charts, an **On track for the half marathon** view, monthly steps with a MoM table, and a Goals view with editable per-user targets and estimated crossing dates.

## Install on Open Wearables 0.11.0

From this repository, with Node 24 and Bun 1.4 available, apply the overlay to a checkout or the public source archive of the pinned revision.

```sh
node scripts/apply-portal.mjs /path/to/open-wearables
cd /path/to/open-wearables/frontend
bun run build
```

For the pinned source archive, add `--archive` to the apply command. Start the upstream frontend as usual. Select a user and click **More Charts** beside **Body**. The route is `/users/{id}/more-charts`. Installation adds one user-tab entry, an opt-in extension to the portal's line chart, and the add-on files. It leaves the original SvelteKit dependencies and Bun lockfile intact. [Native install, image, Compose, and combined overlays](docs/portal.md)

For a stock Compose stack with My scores, use [the combined installer](docs/portal.md#combined-compose-install).

## Personal settings

Copy [the generic example](config/personal.example.json) to an ignored local file and fill in the settings privately. On the **portal frontend** set `CHARTS_PERSONAL_USER_ID` to the intended user and `CHARTS_PERSONAL_CONFIG` to the file path. The native data route uses the existing developer session and the portal's backend URL. It requests the data of the user in the route. Set `CHARTS_TIME_ZONE` for workout weeks and the completed-day cutoff. Set `CHARTS_DAY_CUTOVER` to delay yesterday’s inclusion until a local time after midnight. [Configuration, formulas, and data limits](docs/personal-pack.md)

## Synthetic portal screenshots

The images come from a running Open Wearables 0.11.0 portal using an upstream e2e mock and a synthetic chart API. [Reproduce the fixture run](docs/portal.md#synthetic-portal-test)

| Desktop light | Desktop dark |
| --- | --- |
| [![Native More Charts, desktop light](docs/screenshots/more-charts-desktop-light.png)](docs/screenshots/more-charts-desktop-light.png) | [![Native More Charts, desktop dark](docs/screenshots/more-charts-desktop-dark.png)](docs/screenshots/more-charts-desktop-dark.png) |

| Phone light | Phone dark |
| --- | --- |
| [![Native More Charts, 390 px light](docs/screenshots/more-charts-phone-light.png)](docs/screenshots/more-charts-phone-light.png) | [![Native More Charts, 390 px dark](docs/screenshots/more-charts-phone-dark.png)](docs/screenshots/more-charts-phone-dark.png) |

- [Goal projection example](docs/screenshots/portal-projections.png)
- [Chart catalog](docs/charts.md)
- [Add a chart in 10 minutes](docs/adding-a-chart.md)
- [Upstream portal research](docs/upstream-portal.md)
- [Contributing](CONTRIBUTING.md) · [Changelog](CHANGELOG.md) · [MIT license](LICENSE)
