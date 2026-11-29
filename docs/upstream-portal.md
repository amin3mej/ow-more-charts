# Open Wearables portal research

The shipping overlay targets Open Wearables 0.11.0 at [183e8cc4](https://github.com/the-momentum/open-wearables/commit/183e8cc4). The routing and chart primitives below informed the design. [Native install](portal.md)

Reviewed the public [`main` snapshot](https://github.com/the-momentum/open-wearables/commit/bef97d6125d78e78be4b0858d4b3ddad1f296487) on 2026-11-29. The labels and routes below come from source. A deployed release may differ.

## Closest portal views

**Users → select a user → Scores** (`/users/{id}/scores`) is the closest to “How am I doing?” for health trends. It charts score categories over a selected period, compares providers, and shows scores by day. For underlying measurements, the closest views are Activity, Sleep, Body, and Workouts. The source reviewed contains no portal view labeled “How am I doing.” [Scores page][scores] · [User tab registry][tabs]

**Data Summary** is the closest cross-domain overview. It defaults to the last 30 days and shows how much data was collected by provider, series type, and workout type. Its timelines count records. The main Dashboard shows deployment-wide totals and connections. [Data Summary page][summary] · [Data Summary loader][summary-loader] · [Portal overview][portal]

All user tabs are listed below, in portal order. Paths are relative to `/users/{id}`. API routes in the last column are GETs relative to `/api/v1/users/{user_id}`. [User tab registry][tabs] · [Server API clients][clients] · [OpenAPI spec][spec]

| Portal tab | Portal path | Relevant API reads |
| --- | --- | --- |
| Connections | index | `/connections`, `/sync/runs`, `/sync/history` |
| Data Summary | `/data` | `/summaries/data`, `/summaries/data/timeline` |
| Sources | `/sources` | `/data-sources` |
| Workouts | `/workouts` | `/events/workouts`, `/events/workouts/totals`, `/events/workouts/types`, `/timeseries` |
| Activity | `/activity` | `/summaries/activity`, `/summaries/activity/totals`, `/timeseries` |
| Sleep | `/sleep` | `/events/sleep`, `/events/sleep/totals`, `/summaries/sleep` |
| Meals | `/meals` | `/events/meals` |
| Body | `/body` | `/summaries/body`, `/timeseries` |
| Scores | `/scores` | `/health-scores` |
| Women's Health | `/womens-health` | `/events/menstrual-cycles` |

The portal runs on SvelteKit 2, Svelte 5, TypeScript, and Bun. It draws charts with its own Svelte/SVG components and TypeScript geometry helpers. There is no third-party chart library in this snapshot. [Frontend README][frontend] · [Package manifest][manifest] · [Line chart][chart]

### Body as the design reference

The owner identified the portal's **Body** tab as a suitable reference for the companion. The pinned Body page combines composition figures, a trend-period control and per-source vital cards, with daily samples fetched through a portal route backed by `/timeseries`. The companion's **Charts** view opens on its own **Body** section and retains the composition and latest/low/high/day-count conventions. It uses dated axes, keeps a single visible point, and shows empty cards for unreported metrics. [Body route](https://github.com/the-momentum/open-wearables/blob/bef97d6125d78e78be4b0858d4b3ddad1f296487/frontend/src/routes/%28app%29/users/%5Bid%5D/body/%2Bpage.svelte) · [Daily samples handler](https://github.com/the-momentum/open-wearables/blob/bef97d6125d78e78be4b0858d4b3ddad1f296487/frontend/src/routes/%28app%29/users/%5Bid%5D/body/samples/%2Bserver.ts)

## REST API and auth

- Use the versioned REST API from the companion app's server. The documented third-party auth is the `X-Open-Wearables-API-Key` header. The key can access every user in the deployment. Keep it server-side and enforce the companion app's user access there. The portal uses an HTTP-only developer session cookie and forwards Bearer JWTs server-side. The shared backend auth dependency accepts either a developer JWT or the API key on routes that use it. [API reference][api] · [Frontend README][frontend] · [Backend auth][auth]
- For trends, `/timeseries` supports metric, period, source, and resolution filters. Daily and coarser buckets expose daily-only values such as resting heart rate and nightly HRV. For steps and other movement totals, use reconciled daily values where supported to avoid counting the same time across devices. Time series and event lists use cursors. Health scores use limit and offset. [Data types and aggregation][types] · [API reference][api] · [OpenAPI spec][spec]

## Extension feasibility

- **Backend extension supported.** An installed Python package registers an `OWExtension` in the `open_wearables.extensions` entry-point group. It can mount authenticated FastAPI routes under `/api/v1/ext/{name}`, and can register migrations, Celery tasks and queues, event handlers, or webhook event types. The development Compose stack mounts `./extensions` and startup installs packages found there. The checkout's directory contains just `.gitkeep`. [Extension interface][ext] · [Startup installer][install] · [Compose mounts][compose]
- **Portal tab requires a frontend change.** Tabs and routes are compiled into the SvelteKit app. The backend extension interface exposes no UI registration hook. A custom aggregation could use an extension endpoint, while a new in-portal tab would need a modified frontend build. The add-on applies a small native frontend overlay and reads the API through the portal session. [Extension interface][ext] · [User tab registry][tabs] · [Frontend README][frontend] · [OpenAPI spec][spec]
- Momentum's **Health Scores** add-on is an example of separately packaged scoring. The docs say new native Sleep and Resilience scores moved out of core on November 6, 2026. Provider scores and older stored native scores are still served by the same API, so the companion can display whatever scores exist without requiring the add-on. [Score deprecation][score-docs] · [Official add-on][add-on]

[scores]: https://github.com/the-momentum/open-wearables/blob/bef97d6125d78e78be4b0858d4b3ddad1f296487/frontend/src/routes/%28app%29/users/%5Bid%5D/scores/%2Bpage.svelte
[tabs]: https://github.com/the-momentum/open-wearables/blob/bef97d6125d78e78be4b0858d4b3ddad1f296487/frontend/src/lib/users/tabs.ts
[summary]: https://github.com/the-momentum/open-wearables/blob/bef97d6125d78e78be4b0858d4b3ddad1f296487/frontend/src/routes/%28app%29/users/%5Bid%5D/data/%2Bpage.svelte
[summary-loader]: https://github.com/the-momentum/open-wearables/blob/bef97d6125d78e78be4b0858d4b3ddad1f296487/frontend/src/routes/%28app%29/users/%5Bid%5D/data/%2Bpage.server.ts
[portal]: https://github.com/the-momentum/open-wearables/blob/bef97d6125d78e78be4b0858d4b3ddad1f296487/docs/developer-portal/index.mdx
[clients]: https://github.com/the-momentum/open-wearables/tree/bef97d6125d78e78be4b0858d4b3ddad1f296487/frontend/src/lib/server
[spec]: https://github.com/the-momentum/open-wearables/blob/bef97d6125d78e78be4b0858d4b3ddad1f296487/docs/openapi.json
[frontend]: https://github.com/the-momentum/open-wearables/blob/bef97d6125d78e78be4b0858d4b3ddad1f296487/frontend/README.md
[manifest]: https://github.com/the-momentum/open-wearables/blob/bef97d6125d78e78be4b0858d4b3ddad1f296487/frontend/package.json
[chart]: https://github.com/the-momentum/open-wearables/blob/bef97d6125d78e78be4b0858d4b3ddad1f296487/frontend/src/lib/components/charts/LineChart.svelte
[api]: https://github.com/the-momentum/open-wearables/blob/bef97d6125d78e78be4b0858d4b3ddad1f296487/docs/api-reference/introduction.mdx
[auth]: https://github.com/the-momentum/open-wearables/blob/bef97d6125d78e78be4b0858d4b3ddad1f296487/backend/app/services/api_key_service.py
[types]: https://github.com/the-momentum/open-wearables/blob/bef97d6125d78e78be4b0858d4b3ddad1f296487/docs/architecture/data-types.mdx#resolution-options
[ext]: https://github.com/the-momentum/open-wearables/blob/bef97d6125d78e78be4b0858d4b3ddad1f296487/backend/app/extensions/__init__.py
[install]: https://github.com/the-momentum/open-wearables/blob/bef97d6125d78e78be4b0858d4b3ddad1f296487/backend/scripts/start/install_extensions.sh
[compose]: https://github.com/the-momentum/open-wearables/blob/bef97d6125d78e78be4b0858d4b3ddad1f296487/docker-compose.yml
[score-docs]: https://github.com/the-momentum/open-wearables/blob/bef97d6125d78e78be4b0858d4b3ddad1f296487/docs/scores/health-scores.mdx#deprecation-of-ow-native-scores
[add-on]: https://openwearables.io/platform/health-scores
