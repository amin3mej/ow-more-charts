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

## Combined Compose install

For a running stock 0.11.0 Compose project and a local [My scores checkout](https://github.com/amin3mej/ow-personal-scores) with its `portal/apply.py` and `portal/compose.yml`, run this from the More Charts checkout.

```sh
./scripts/install-combined.sh /path/to/open-wearables /path/to/ow-personal-scores
```

Use the existing Compose project name and put the public `VITE_API_URL` in the stock project's private `frontend/.env`. The script stages the pinned source, copies `frontend/.env` into it, and applies My scores followed by More Charts. The upstream `.dockerignore` excludes the private env file from the build context. The installer passes only `VITE_API_URL` as a build argument and bakes it as the combined frontend image's default. Compose runtime environment settings can override it. The stock `API_URL` still handles the frontend server's internal backend connection. Treat `VITE_API_URL` as public because clients and the image can see it.

The command needs Docker Compose, a running Docker daemon, curl and tar. It uses Node and Python containers for the apply steps. The charts apply command accepts `--skip-install`, so a bare Node container can finish without Bun. The stock Bun Dockerfile installs dependencies during the image build. The installer builds and starts the My scores sidecar and replaces the frontend in the existing project. The existing app and database stay running. An optional third argument is a local Compose override for private mounts or environment variables. You can also set `OW_PERSONAL_SCORES_CONFIG` to the absolute path to your private scorer config.

After install, open a user and check **Body → More Charts → My scores → Scores**. To return to the stock frontend, run the original Compose setup with the previous frontend image.
