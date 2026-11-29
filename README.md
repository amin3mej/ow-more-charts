# OW More Charts

A standalone, MIT-licensed dashboard for exploring one user's Open Wearables data. It adds 27 charts for movement, sleep, recovery, workouts, body measurements and recording coverage. Each chart lives in one file. The dashboard includes light and dark themes, a phone layout, period comparison, a saved chart layout, and CSV and PNG exports.

## Where it fits

The companion's **Charts** view opens on **Body**, inspired by the portal's composition tiles and vital cards. Weight, body fat, lean mass, BMI, and height have dated axes, latest/low/high values, and recorded-day counts. Lean mass and BMI use their own recorded API series. Select **All charts** to explore the full catalog, or bookmark `?view=body` to go straight to Body. The reviewed Open Wearables portal has a Body tab and no separate page titled “How am I doing?”. See [the upstream research](docs/upstream-portal.md) for the chart and API map.

Open Wearables supports Python backend extensions. The reviewed portal has no frontend registration hook and draws its own charts in Svelte and SVG. This project uses Apache ECharts for responsive visualizations and PNG export. Run it next to the portal and open its URL directly. No Open Wearables fork, portal rebuild, backend extension, or separate scores project is required.

## Try the synthetic demo

In a copy of the repository with Node.js 24 or later, run these three commands.

```sh
npm ci
npm run build
npm start
```

Open `http://127.0.0.1:4173`. Demo mode is the default and uses generated data held inside the app. Its preset ranges end on June 14, 2026. The demo includes sparse synthetic weight, body fat, lean mass, height, and BMI readings.

| Desktop light | Desktop dark |
| --- | --- |
| [![Desktop, light theme](docs/screenshots/desktop-light.png)](docs/screenshots/desktop-light.png) | [![Desktop, dark theme](docs/screenshots/desktop-dark.png)](docs/screenshots/desktop-dark.png) |

| Phone light | Phone dark |
| --- | --- |
| [![Phone, light theme](docs/screenshots/phone-light.png)](docs/screenshots/phone-light.png) | [![Phone, dark theme](docs/screenshots/phone-dark.png)](docs/screenshots/phone-dark.png) |

## Connect a self-hosted installation

Copy `.env.example` to `.env`, set the variables below privately, then run `npm start`. The API key comes from the Open Wearables developer portal under **Settings → Credentials → API Keys**. Use the Open Wearables API backend URL and the UUID of the user you intend to display. [Open Wearables API authentication](https://github.com/the-momentum/open-wearables/blob/bef97d6125d78e78be4b0858d4b3ddad1f296487/docs/api-reference/introduction.mdx#authentication)

| Variable | Meaning |
| --- | --- |
| `CHARTS_MODE` | `demo` by default. Set `live` to enable API reads. |
| `OW_BASE_URL` | Live only. Backend base URL before `/api/v1`. A path prefix is supported. |
| `OW_API_KEY` | Live only. Server-side Open Wearables API key. |
| `OW_USER_ID` | Live only. The fixed Open Wearables user UUID. |
| `CHARTS_TIME_ZONE` | IANA time zone for workout grouping and clock-time fallback. Defaults to `UTC`. |
| `HOST` / `PORT` | Listen host and port. Defaults are `127.0.0.1` and `4173`. |

The live dashboard is single-user and has no sign-in of its own. Keep it on loopback or place it behind an authenticated reverse proxy that protects the entire origin, including `/api/data`. It can run on a private sibling hostname beside the portal. An upstream key can access the deployment, while this server only requests the configured user's chart fields. The key and user UUID stay on the server. The browser stores only chart order, chart visibility and theme. Downloads contain the plotted data and are saved by the browser.

API compatibility was checked against the [pinned OpenAPI and source snapshot](https://github.com/the-momentum/open-wearables/commit/bef97d6125d78e78be4b0858d4b3ddad1f296487) and synthetic adapter fixtures. The pinned snapshot's endpoints and query options are the compatibility target. Live and seeded Open Wearables interoperability remains unverified.

### Docker

```sh
docker build -t ow-more-charts .
docker run --rm -p 127.0.0.1:4173:4173 ow-more-charts
```

For live mode pass `--env-file .env -e HOST=0.0.0.0` before the image name. Set the backend address so it is reachable from the container. On a shared Docker network, use the backend service DNS name and its container port.

## Charts and development

- [Chart catalog, formulas, units and coverage limits](docs/charts.md)
- [Add a chart in 10 minutes](docs/adding-a-chart.md)
- [Contributing](CONTRIBUTING.md)
- [Changelog](CHANGELOG.md) and [MIT license](LICENSE)
