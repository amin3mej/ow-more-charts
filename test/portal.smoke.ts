import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { access, mkdtemp, mkdir, rm, writeFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';
import { test } from 'node:test';
import { chromium } from 'playwright';
import { demoDataset, demoEnd, demoPersonal } from '../src/demo.ts';
import { localDay, shift } from '../src/data.ts';

test('native More Charts tab on Open Wearables 0.11.0 with synthetic HTTP fixtures', { timeout: 45000 }, async t => {
  const root = process.env.OW_PORTAL_ROOT;
  assert.ok(root, 'Set OW_PORTAL_ROOT to the applied upstream source root and build its frontend.');
  const frontend = resolve(root, 'frontend');
  const bun = process.env.BUN_BIN ?? 'bun';
  const fixtureLib = await import(join(frontend, 'e2e/fixtures.ts'));
  const user = fixtureLib.makeUsers()[6];
  const { CREDENTIALS } = fixtureLib;
  const temp = await mkdtemp(join(tmpdir(), 'ow-more-charts-test-'));
  t.after(() => rm(temp, { recursive: true, force: true }));
  const fixture = demoDataset({ from: shift(demoEnd, -89), to: demoEnd, zone: 'UTC' }).data;
  const personalFile = join(temp, 'personal.json');
  await writeFile(personalFile, JSON.stringify({ ...demoPersonal, sleepNeedHours: 8 }));
  const today = localDay(Date.now(), 'UTC');
  fixture.activity.push(
    { date: shift(today, -1), steps: 1234, active_minutes: 10, active_calories_kcal: null },
    { date: today, steps: 12, active_minutes: 1, active_calories_kcal: null },
  );
  await writeFile(join(temp, 'gym.json'), JSON.stringify(fixture.gym));

  async function port() {
    const server = createServer();
    await new Promise<void>((done, fail) => server.once('error', fail).listen(0, '127.0.0.1', done));
    const selected = server.address();
    assert.ok(selected && typeof selected === 'object');
    await new Promise<void>(done => server.close(() => done()));
    return selected.port;
  }
  async function waitFor(url: string) {
    for (let tries = 0; tries < 45; tries++) {
      if (await fetch(url, { redirect: 'manual' }).catch(() => undefined)) return;
      await delay(100);
    }
    assert.fail('Server did not start: ' + url);
  }
  const mockPort = await port();
  const mock = spawn(bun, ['e2e/mock-api.ts'], {
    cwd: frontend, env: { ...process.env, MOCK_API_PORT: String(mockPort) }, stdio: 'inherit',
  });
  t.after(() => { mock.kill(); });
  const mockOrigin = 'http://127.0.0.1:' + mockPort;
  await waitFor(mockOrigin + '/login');

  const source = { provider: 'garmin', device_name: 'Fixture watch' };
  const units = { weight: 'kg', body_fat_percentage: 'percent', height: 'cm', body_mass_index: 'kg_m2',
    lean_body_mass: 'kg', vo2_max: 'ml_kg_min', heart_rate_variability_sdnn: 'ms', respiratory_rate: 'brpm' };
  const nightly = fixture.sleep.map((row, index) => ({
    id: 'fixture-sleep-' + index, start_time: row.start_time, end_time: row.end_time, source, zone_offset: row.zone_offset,
    duration_seconds: (row.duration_minutes ?? 0) * 60, sleep_duration_seconds: (row.duration_minutes ?? 0) * 60,
    time_in_bed_seconds: ((row.duration_minutes ?? 0) + 20) * 60, is_nap: false,
    efficiency_percent: row.efficiency_percent, stages: row.stages,
  }));
  const paths = new Map<string, unknown[]>([
    ['summaries/activity', fixture.activity], ['summaries/recovery', fixture.recovery], ['summaries/sleep', fixture.sleep],
    ['timeseries', fixture.body.map(row => ({ ...row, unit: units[row.type], source }))],
    ['events/sleep', nightly],
    ['events/workouts', fixture.workouts.map((workout, index) => ({
      ...workout, id: 'synthetic-' + index, segments: workout.laps?.map(lap => ({ ...lap, kind: 'lap' })),
    }))],
  ]);
  const workoutRequests: URL[] = [];
  const seriesRequests: URL[] = [];
  const bridge = createServer(async (request, response) => {
    try {
      const url = new URL(request.url ?? '/', mockOrigin);
      const path = url.pathname.replace('/api/v1/users/' + user.id + '/', '');
      if (request.method === 'GET' && (paths.has(path) || path === 'events/sleep/totals')) {
        if (!request.headers.authorization?.startsWith('Bearer ')) {
          response.writeHead(401).end();
          return;
        }
        if (path === 'events/workouts') workoutRequests.push(url);
        if (path === 'timeseries') seriesRequests.push(url);
        response.setHeader('content-type', 'application/json');
        const params = url.searchParams;
        const from = (params.get('start_date') ?? params.get('start_time') ?? '').slice(0, 10);
        const to = (params.get('end_date') ?? params.get('end_time') ?? '9999').slice(0, 10);
        const types = params.getAll('types');
        if (path === 'events/sleep/totals') {
          const nights = nightly.filter(row => row.end_time && row.end_time.slice(0, 10) >= from && row.end_time.slice(0, 10) <= to);
          response.end(JSON.stringify({ count: nights.length, naps: 0,
            sleep_duration_seconds: nights.reduce((sum, row) => sum + row.sleep_duration_seconds, 0),
            time_in_bed_seconds: nights.reduce((sum, row) => sum + row.time_in_bed_seconds, 0),
            avg_efficiency_percent: nights.length ? 95 : null,
          }));
          return;
        }
        const data = (paths.get(path) ?? []).filter(item => {
          const row = item as { date?: string; timestamp?: string; start_time?: string; end_time?: string; type?: string };
          const date = (row.date ?? row.timestamp ?? (path === 'events/sleep' ? row.end_time : row.start_time) ?? '').slice(0, 10);
          return date >= from && date <= to && (!types.length || types.includes(row.type ?? ''));
        });
        const limit = Math.min(params.get('filter_by_priority') ? 150 : 1000, Number(params.get('limit') ?? 50));
        const offset = Number(params.get('cursor') ?? '0');
        const page = data.slice(offset, offset + limit);
        response.end(JSON.stringify({ data: page, pagination: { has_more: offset + limit < data.length,
          total_count: data.length, next_cursor: offset + limit < data.length ? String(offset + limit) : null } }));
        return;
      }
      const body = await new Promise<Buffer>((done, fail) => {
        const chunks: Buffer[] = [];
        request.on('data', chunk => chunks.push(chunk));
        request.on('end', () => done(Buffer.concat(chunks)));
        request.on('error', fail);
      });
      const upstream = await fetch(url, { method: request.method, headers: request.headers as HeadersInit,
        body: body.length ? new Uint8Array(body) : undefined, redirect: 'manual' });
      response.writeHead(upstream.status, Object.fromEntries(upstream.headers));
      response.end(Buffer.from(await upstream.arrayBuffer()));
    } catch {
      response.writeHead(500).end();
    }
  });
  await new Promise<void>((done, fail) => bridge.once('error', fail).listen(0, '127.0.0.1', done));
  t.after(() => bridge.close());
  const address = bridge.address();
  assert.ok(address && typeof address === 'object');
  const portalPort = await port();
  const origin = 'http://127.0.0.1:' + portalPort;
  const portal = spawn(bun, ['build/index.js'], {
    cwd: frontend, env: { ...process.env, HOST: '127.0.0.1', PORT: String(portalPort), ORIGIN: origin,
      API_URL: 'http://127.0.0.1:' + address.port, VITE_API_URL: 'http://127.0.0.1:' + address.port,
      CHARTS_PERSONAL_USER_ID: user.id, CHARTS_PERSONAL_CONFIG: personalFile,
      CHARTS_HEVY_FILE: join(temp, 'gym.json'), CHARTS_HEVY_API_ENABLED: 'false', CHARTS_TIME_ZONE: 'UTC',
      CHARTS_DAY_CUTOVER: '00:00', OW_E2E: '1', OW_PERSONAL_SCORES_URL: 'http://127.0.0.1:' + address.port,
    },
    stdio: 'inherit',
  });
  t.after(() => { portal.kill(); });
  await waitFor(origin + '/login');
  const endpoint = '/users/' + user.id + '/more-charts';
  const guarded = await fetch(origin + endpoint + '/data?kind=body&from=' + demoEnd + '&to=' + demoEnd, { redirect: 'manual' });
  assert.equal(guarded.status, 303);
  assert.match(guarded.headers.get('location') ?? '', /\/login$/);

  const systemChrome = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
  const executablePath = process.env.CHROME_BIN ?? await access(systemChrome).then(() => systemChrome, () => undefined);
  const browser = await chromium.launch({ executablePath });
  t.after(() => browser.close());
  const page = await browser.newPage({ viewport: { width: 1440, height: 1080 }, colorScheme: 'light' });
  const errors: string[] = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.route('**/*', route => new URL(route.request().url()).origin === origin ? route.continue() : route.abort());
  await page.goto(origin + '/login');
  await page.getByLabel('Email').fill(CREDENTIALS.email);
  await page.getByLabel('Password').fill(CREDENTIALS.password);
  await page.getByRole('button', { name: /sign in/i }).click();
  await page.waitForURL(url => url.pathname !== '/login');
  const prefix = '/users/' + user.id;
  const period = '?from=' + shift(demoEnd, -29) + '&to=' + demoEnd;
  await page.goto(origin + prefix + '/body' + period);
  const tabs = page.getByRole('navigation', { name: 'User sections' });
  const more = tabs.getByRole('link', { name: 'More Charts', exact: true });
  const names = await tabs.getByRole('link').allTextContents();
  const bodyTab = names.findIndex(name => name.trim() === 'Body');
  const scoresTab = names.findIndex(name => name.trim() === 'Scores');
  const myScoresTab = names.findIndex(name => name.trim() === 'My scores');
  assert.equal(names[bodyTab + 1].trim(), 'More Charts');
  assert.ok(scoresTab > bodyTab + 1);
  if (myScoresTab !== -1) {
    assert.equal(myScoresTab, bodyTab + 2);
    assert.ok(myScoresTab < scoresTab);
    await tabs.getByRole('link', { name: 'My scores', exact: true }).click();
    await page.waitForURL(url => url.pathname === prefix + '/my-scores');
    await tabs.getByRole('link', { name: 'My scores', exact: true }).waitFor();
  }
  await more.click();
  await page.waitForURL(url => url.pathname === endpoint);
  const view = page.getByLabel('Chart view', { exact: true });
  await page.getByRole('heading', { name: 'Mean daily steps by month' }).waitFor();
  assert.equal(await view.inputValue(), 'overview');
  assert.equal(await page.locator('[data-chart="weight"]').count(), 0);
  await page.getByRole('heading', { name: /Zofia/ }).waitFor();
  assert.equal(await more.getAttribute('aria-current'), 'page');
  await page.goto(origin + endpoint + period);
  await view.selectOption('body');
  const weightCard = page.locator('[data-chart="weight"]');
  const weight = weightCard.locator('svg').first();
  await weight.waitFor();
  assert.equal(await weightCard.locator('dl dd').last().textContent(), '14');
  await page.getByRole('button', { name: 'Export Body weight', exact: true }).click();
  const [png] = await Promise.all([
    page.waitForEvent('download'), page.getByRole('button', { name: 'Export Body weight as PNG' }).click(),
  ]);
  assert.equal(png.suggestedFilename(), 'weight.png');
  await view.selectOption('on-track');
  await page.getByRole('heading', { name: 'On track for the half marathon' }).waitFor();
  await page.locator('[data-chart="running-plan"] svg').first().waitFor();
  assert.equal(await page.locator('[data-tone]').count(), 6);
  const screenshotDir = process.env.PORTAL_SCREENSHOTS;
  if (screenshotDir) {
    await mkdir(screenshotDir, { recursive: true });
    await page.screenshot({ path: join(screenshotDir, 'portal-on-track.png') });
  }
  await view.selectOption('personal-pack');
  await page.locator('[data-chart="gym-top-set"] svg').first().waitFor();
  assert.deepEqual(await page.locator('[data-chart]').evaluateAll(cards => cards.map(card => card.getAttribute('data-chart'))), [
    'running-plan', 'long-run-cap', 'easy-pace', 'long-run-drift', 'resting-baseline', 'sdnn-baseline',
    'weight-goals', 'body-fat', 'training-load', 'pre-run-sleep', 'race-predictions',
    'gym-consistency', 'gym-top-set', 'vo2-max',
  ]);
  await writeFile(personalFile, JSON.stringify({ ...demoPersonal, maxHrBpm: null }));
  await page.reload();
  await page.locator('[data-chart="training-load"]').getByText('Configured max HR', { exact: false }).first().waitFor();
  await writeFile(personalFile, JSON.stringify({ ...demoPersonal, sleepNeedHours: 8 }));
  await page.reload();

  await view.selectOption('goals');
  await page.getByRole('heading', { name: 'Weight goal' }).first().waitFor();
  assert.equal(await page.getByRole('heading', { name: 'Weight goal' }).count(), 3);
  await page.getByText('Estimated date', { exact: true }).first().waitFor();
  const fitWindow = page.getByRole('group', { name: 'Projection window' });
  assert.equal(await fitWindow.getByRole('button', { name: '8 weeks' }).getAttribute('aria-pressed'), 'true');
  await fitWindow.getByRole('button', { name: '4 weeks' }).click();
  await page.getByRole('heading', { name: '4-week trend' }).first().waitFor();
  await fitWindow.getByRole('button', { name: '12 weeks' }).click();
  await page.getByRole('heading', { name: '12-week trend' }).first().waitFor();
  await page.getByRole('button', { name: 'Add goal' }).click();
  const goal = page.getByRole('dialog', { name: 'Add goal' });
  await goal.getByLabel('Metric', { exact: true }).selectOption('body_fat_percentage');
  await goal.getByLabel('Target value').fill('17.4');
  await goal.getByRole('button', { name: 'Save goal' }).click();
  await page.getByRole('heading', { name: 'Body fat goal' }).waitFor();
  await page.reload();
  await page.getByRole('heading', { name: 'Body fat goal' }).waitFor();
  await page.getByRole('button', { name: 'Edit Body fat goal' }).click();
  const editor = page.getByRole('dialog', { name: 'Edit goal' });
  await editor.getByLabel('Target date (optional)').fill(shift(demoEnd, 35));
  await editor.getByRole('button', { name: 'Save goal' }).click();
  await page.getByText('by ' + shift(demoEnd, 35), { exact: false }).waitFor();
  if (screenshotDir) {
    await page.evaluate(() => window.scrollTo(0, 0));
    await page.screenshot({ path: join(screenshotDir, 'portal-projections.png') });
    await page.setViewportSize({ width: 390, height: 1120 });
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), 390);
    await page.setViewportSize({ width: 1440, height: 1080 });
  }
  const otherUser = fixtureLib.makeUsers()[7];
  await page.goto(origin + '/users/' + otherUser.id + '/more-charts' + period + '&view=projections');
  await page.getByText('No projection goals yet').waitFor();
  await page.goto(origin + endpoint + period + '&view=projections');
  await page.getByRole('heading', { name: 'Body fat goal' }).waitFor();
  await view.selectOption('activity');
  await page.getByRole('table', { name: 'Monthly steps' }).getByText('Partial').waitFor();
  await view.selectOption('patterns');
  await page.getByRole('table', { name: 'Month in review' }).getByText('Weight change (kg)').waitFor();
  await page.getByRole('table', { name: 'Best and worst step days' }).getByText('Highest', { exact: true }).first().waitFor();
  await page.goto(origin + endpoint + '?from=' + shift(today, -1) + '&to=' + today + '&view=activity');
  const steps = page.locator('[data-chart="steps"]');
  await steps.getByText('Today so far · 12 steps.', { exact: true }).waitFor();
  await steps.getByText(/^Chart details/).click();
  await steps.getByText('Steps · 1 of 1 days', { exact: false }).waitFor();
  assert.equal(await steps.locator('svg line[opacity="0.45"]').count(), 1);
  const refs = process.env.PORTAL_REFERENCES;
  if (refs) await mkdir(refs, { recursive: true });
  if (screenshotDir || refs) {
    for (const [device, width] of [['desktop', 1440], ['phone', 390]] as const) {
      await page.setViewportSize({ width, height: device === 'desktop' ? 1080 : 1120 });
      for (const theme of ['light', 'dark'] as const) {
        await page.context().addCookies([{ name: 'ow-theme', value: theme, url: origin }]);
        let bodyBackground: string | undefined;
        for (const slug of ['body', 'sleep', 'more-charts']) {
          await page.goto(origin + prefix + '/' + slug + period);
          const native = page.getByRole('navigation', { name: 'User sections' });
          await native.locator('[aria-current="page"]').waitFor();
          if (slug === 'more-charts') {
            await page.getByRole('table', { name: 'Monthly steps' }).waitFor();
            assert.equal(await view.inputValue(), 'overview');
          }
          assert.equal(await page.locator('html').getAttribute('class'), theme);
          assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), width);
          const background = await page.evaluate(() => getComputedStyle(document.body).backgroundColor);
          if (bodyBackground) assert.equal(background, bodyBackground);
          else bodyBackground = background;
          const folder = slug === 'more-charts' ? screenshotDir : refs;
          if (folder) await page.screenshot({ path: join(folder, slug + '-' + device + '-' + theme + '.png') });
        }
      }
    }
  }
  await page.getByRole('navigation', { name: 'User sections' }).getByRole('link', { name: 'Scores', exact: true }).click();
  await page.waitForURL(url => url.pathname === prefix + '/scores');
  await page.getByRole('link', { name: 'Scores', exact: true }).and(page.locator('[aria-current="page"]')).waitFor();
  assert.deepEqual(errors, []);
  assert.ok(workoutRequests.some(url => url.searchParams.getAll('include').join(',') === 'zones,segments' && !url.searchParams.has('source_selection')));
  assert.ok(seriesRequests.some(url => url.searchParams.get('filter_by_priority') === 'true' && !url.searchParams.has('source_selection')));
});
