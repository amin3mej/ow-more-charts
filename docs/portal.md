# Native portal installation

The compatible base is Open Wearables 0.11.0 at [183e8cc4](https://github.com/the-momentum/open-wearables/commit/183e8cc4). Use a clean checkout or extract the [pinned archive](https://codeload.github.com/the-momentum/open-wearables/tar.gz/183e8cc4). Run these from the overlay repository.

```sh
node scripts/apply-portal.mjs /path/to/open-wearables
OW_PORTAL_ROOT=/path/to/open-wearables npm run build
```

Add `--archive` to the apply command for the pinned tarball. The overlay is idempotent. It inserts **More Charts** immediately after the Body anchor, registers `/users/{id}/more-charts`, and adds optional sparse-point, gap, range-band, flag, and export support to the existing native SVG primitive. Existing Body and Sleep chart calls use their original options. Apply a sibling scores overlay to the same pinned source independently, then build that frontend once. Ordering after Body follows insertion order when two add-ons use that anchor.

The tab inherits the user header, native header actions, developer login and password policies. The data route uses the portal's backend address and Bearer session. The API key for the standalone version is obsolete. Configured personal settings and the Hevy file are scoped to the configured route user. In 0.11.0 the chart adapter uses daily `filter_by_priority=true` for body time series and requests the supported workout zones and segments. It removes repeated IDs and coalesces identical type/start/end intervals. Workouts that appear across devices with different intervals can still be counted twice.

## Image

Build the native frontend image from this repository. The Dockerfile downloads the pinned public source, applies the overlay and runs the upstream frontend build. It includes the portal frontend. Its backend address stays runtime configuration.

```sh
docker build -t open-wearables-portal-more-charts:0.11.0 .
```

For a combined build with other overlays, apply both to the same upstream source tree, then build with that tree's `frontend/Dockerfile` and `frontend/` context.

## Compose

From the pinned **Open Wearables source** directory after its normal backend setup, point to this repository and apply the Compose override.

```sh
export OW_MORE_CHARTS_DIR=/path/to/ow-more-charts
docker compose -f docker-compose.yml -f "$OW_MORE_CHARTS_DIR/compose.more-charts.yml" up --build -d frontend
```

The override replaces only the frontend build and image, retaining the upstream service network, backend address, and port. To use private files in a container, mount them read-only through your local deployment override. Set the corresponding container paths and user binding on the `frontend` service. Your Docker build context excludes `config/*.local.json` and `config/*.private.json`.

## Synthetic portal test

Use the original pinned frontend plus the overlay. The test below launches the built Bun portal, the Open Wearables upstream e2e mock, and a local bridge serving synthetic health and workout fixtures. Chrome visits the native Body, Sleep and More Charts routes. No requests are made to an Open Wearables deployment.

```sh
npm ci
export OW_PORTAL_ROOT=/path/to/open-wearables
npm run build
PORTAL_SCREENSHOTS=docs/screenshots PORTAL_REFERENCES=/tmp/ow-more-charts-references npm run smoke:portal
```

Use `BUN_BIN` and `CHROME_BIN` to point to existing installations when needed. The fixture suite checks the body charts, onboarding into the real tab, the On track status cards, the optional Hevy file, all three projection windows, and the partial-month table. Captures use the portal theme cookie and include light and dark at desktop width and 390 px.
