# Native portal installation

The compatible base is Open Wearables 0.11.0 at [183e8cc4](https://github.com/the-momentum/open-wearables/commit/183e8cc4). Use a clean checkout or extract the [pinned archive](https://codeload.github.com/the-momentum/open-wearables/tar.gz/183e8cc4). Run these from the overlay repository.

```sh
node scripts/apply-portal.mjs /path/to/open-wearables
OW_PORTAL_ROOT=/path/to/open-wearables npm run build
```

Add `--archive` to the apply command for the pinned tarball. The overlay is idempotent. It inserts one tab entry immediately after **Body**, registers `/users/{id}/more-charts`, and adds optional sparse-point, gap, range-band, flag, and export support to the existing native SVG primitive. Existing routes stay in place, and Body and Sleep chart calls use their original options.

For a combined frontend, apply the separate **My scores** overlay first, then run the More Charts apply command against the same pinned source before building. This puts the tabs in order **Body → More Charts → My scores → Scores**. If the scores overlay is applied later, rerun the More Charts apply command before rebuilding to restore adjacency to Body.

**My scores** has its own backend sidecar and original formulas for today's sleep, recovery, and activity. It shows 30-day trends and component breakdowns. The stock **Scores** tab shows scores stored by Open Wearables and its providers.

The tab inherits the user header, native header actions, developer login and password policies. The data route uses the portal's backend address and Bearer session. The API key for the standalone version is obsolete. Configured personal settings and the Hevy file are scoped to the configured route user. In 0.11.0 the chart adapter uses daily `filter_by_priority=true` for body time series and requests the supported workout zones and segments. It removes repeated IDs and coalesces identical type/start/end intervals. Workouts that appear across devices with different intervals can still be counted twice.

## Image

Build the native frontend image from this repository. The Dockerfile downloads the pinned public source, applies the overlay and runs the upstream frontend build. It includes the portal frontend. Its backend address stays runtime configuration.

```sh
docker build -t open-wearables-portal-more-charts:0.11.0 .
```

For a combined build with other overlays, apply both to the same upstream source tree, then build with that tree's `frontend/Dockerfile` and `frontend/` context.

## Compose

Run the commands from the directory of your existing Open Wearables 0.11.0 Compose project. Use the same project name, `.env`, and Compose files you already run, then append the More Charts override. For a stack whose Compose file is named `docker-compose.yml`, run the following commands.

```sh
export OW_MORE_CHARTS_DIR=/path/to/ow-more-charts
docker compose -f docker-compose.yml -f "$OW_MORE_CHARTS_DIR/compose.more-charts.yml" config --quiet
docker compose -f docker-compose.yml -f "$OW_MORE_CHARTS_DIR/compose.more-charts.yml" up --build --no-deps -d frontend
```

The override replaces only the frontend build and image, retaining the upstream service network, backend address, and port. To use private files in a container, mount them read-only through your local deployment override. Set the corresponding container paths and user binding on the `frontend` service. Your Docker build context excludes `config/*.local.json` and `config/*.private.json`.

Save the original frontend image tag or digest before switching. Check **More Charts** and **Scores** from the same user page. To roll back, run `docker compose up -d --no-deps --force-recreate frontend` with the original Compose files and the saved stock frontend pin. The overlay has no database migrations.

## Upgrade Open Wearables

1. Check the add-on's compatibility pin before upgrading your deployment. This release supports OW **0.11.0 at 183e8cc4**. The apply script rejects checkouts at a different revision and archives with a different frontend version. Use `--archive` for the matching published archive.
2. When a compatible add-on revision is available, start from its fresh pinned OW checkout or archive. Apply any sibling overlay to the same source first, then apply More Charts and build. Carry over private settings and file mounts through your existing runtime configuration.
3. Validate the merged Compose config and smoke-test the rebuilt frontend against a matching test backend. Follow upstream instructions for backend and database upgrades. Deploy the matching frontend using the Compose command above and check Body, More Charts, and Scores.
4. To port the add-on to an unsupported release, inspect the new portal tab registry and line-chart interface, verify the API contracts, and update the pin in `scripts/apply-portal.mjs` and `Dockerfile`. Rerun the build and portal smoke test before switching versions.

The apply script modifies Open Wearables frontend code in the image you build locally. Self-hosted installation requires no upstream merge. Shipping the tab directly in the stock upstream image would require an accepted frontend-tab hook or upstream integration.

## Synthetic portal test

Use the original pinned frontend plus the overlay. The test below launches the built Bun portal, the Open Wearables upstream e2e mock, and a local bridge serving synthetic health and workout fixtures. Chrome visits the native Body, Sleep and More Charts routes. No requests are made to an Open Wearables deployment.

```sh
npm ci
export OW_PORTAL_ROOT=/path/to/open-wearables
npm run build
PORTAL_SCREENSHOTS=docs/screenshots PORTAL_REFERENCES=/tmp/ow-more-charts-references npm run smoke:portal
```

Use `BUN_BIN` and `CHROME_BIN` to point to existing installations when needed. The fixture suite checks the body charts, onboarding into the real tab, the On track status cards, the optional Hevy file, all three projection windows, and the partial-month table. Captures use the portal theme cookie and include light and dark at desktop width and 390 px.
