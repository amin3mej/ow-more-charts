import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { access, mkdir, readFile } from 'node:fs/promises';
import { createServer } from 'node:net';
import { setTimeout as delay } from 'node:timers/promises';
import { test } from 'node:test';
import { chromium } from 'playwright';

const bound = createServer();
await new Promise<void>(resolve => bound.listen(0, '127.0.0.1', resolve));
const address = bound.address();
assert.ok(address && typeof address === 'object');
const port = address.port;
await new Promise<void>((resolve, reject) => bound.close(error => error ? reject(error) : resolve()));

test('production demo in Chrome · layout, date controls, comparison and downloads', async t => {
  const origin = `http://127.0.0.1:${port}`;
  const child = spawn(process.execPath, ['server/index.ts'], {
    env: { ...process.env, HOST: '127.0.0.1', PORT: String(port), CHARTS_MODE: 'demo', CHARTS_TIME_ZONE: 'UTC' },
    stdio: 'inherit',
  });
  t.after(() => { child.kill(); });
  for (let tries = 0; tries < 30; tries++) {
    const ready = await fetch(origin + '/api/config').catch(() => undefined);
    if (ready?.ok) break;
    if (tries === 29) assert.fail('Demo server did not start');
    await delay(100);
  }
  const installedChrome = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
  const executablePath = process.env.CHROME_BIN ?? await access(installedChrome).then(() => installedChrome, () => undefined);
  const browser = await chromium.launch({ executablePath });
  t.after(() => browser.close());
  const desktop = await browser.newContext({ viewport: { width: 1440, height: 1000 }, colorScheme: 'light' });
  const page = await desktop.newPage();
  const errors: string[] = [];
  const outgoing: string[] = [];
  page.on('pageerror', error => errors.push(error.message));
  page.on('console', message => { if (message.type() === 'error') errors.push(message.text()); });
  await page.route('**/*', route => {
    if (new URL(route.request().url()).origin === origin) return route.continue();
    outgoing.push(route.request().url());
    return route.abort();
  });
  await page.goto(origin);
  await page.getByRole('heading', { name: 'How am I doing?' }).waitFor();
  await page.getByText('Synthetic demo').waitFor();
  await page.getByRole('heading', { name: 'Body trends' }).waitFor();
  assert.equal(await page.getByRole('link', { name: 'Body', exact: true }).getAttribute('aria-current'), 'page');
  const weight = page.locator('[data-chart="weight"]');
  await weight.locator('canvas').first().waitFor();
  assert.equal(await weight.locator('.chart-stats dd').last().textContent(), '14');
  const fat = page.locator('[data-chart="body-fat"]');
  const lean = page.locator('[data-chart="lean-mass"]');
  await fat.locator('canvas').first().waitFor();
  assert.equal(await fat.locator('.chart-stats dd').last().textContent(), '6');
  assert.equal(await lean.locator('.chart-stats dd').last().textContent(), '2');
  assert.equal(await page.locator('[data-chart]').count(), 10);
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), 1440);

  const screenshotDir = process.env.DEMO_SCREENSHOTS;
  if (screenshotDir) {
    await mkdir(screenshotDir, { recursive: true });
    await page.screenshot({ path: screenshotDir + '/desktop-light.png' });
    await page.getByRole('button', { name: 'Switch to dark theme' }).click();
    await weight.locator('canvas').first().waitFor();
    await page.screenshot({ path: screenshotDir + '/desktop-dark.png' });
    await page.getByRole('button', { name: 'Switch to light theme' }).click();
  }

  const [bodyDownload] = await Promise.all([
    page.waitForEvent('download'), page.getByRole('button', { name: 'Export Body fat as CSV' }).click(),
  ]);
  const bodyCsv = await readFile((await bodyDownload.path())!, 'utf8');
  assert.match(bodyCsv, /"Selected","2026-05-16",\d+(?:\.\d+)?\r\n/);
  assert.match(bodyCsv, /"Selected","2026-05-17",\r\n/);
  await page.getByRole('button', { name: '7D', exact: true }).click();
  await lean.getByText('Missing in this range · Lean body mass').waitFor();
  await page.getByRole('button', { name: '30D', exact: true }).click();

  await page.getByRole('link', { name: 'All charts', exact: true }).click();
  await page.locator('[data-chart="coverage"] canvas').first().waitFor();
  assert.equal(await page.locator('[data-chart]').count(), 27);
  assert.equal(await page.locator('[data-chart]').filter({ has: page.locator('canvas') }).count(), 27);
  await page.goBack();
  await page.getByRole('heading', { name: 'Body trends' }).waitFor();
  await page.goForward();
  await page.getByRole('heading', { name: 'All trends' }).waitFor();

  await page.getByRole('button', { name: '7D', exact: true }).click();
  await page.getByText('Jun 8 – Jun 14, 2026').waitFor();
  await page.getByRole('button', { name: '90D', exact: true }).click();
  await page.getByText('Mar 17 – Jun 14, 2026').waitFor();
  await page.getByRole('button', { name: '1Y', exact: true }).click();
  await page.getByText('Jun 15, 2025 – Jun 14, 2026').waitFor();
  await page.getByRole('button', { name: '30D', exact: true }).click();

  await page.getByRole('checkbox', { name: 'Compare previous period' }).check();
  await page.getByText('Previous period · Apr 16 – May 15, 2026').waitFor();
  const [csvDownload] = await Promise.all([
    page.waitForEvent('download'), page.getByRole('button', { name: 'Export Daily steps as CSV' }).click(),
  ]);
  const csv = await readFile((await csvDownload.path())!, 'utf8');
  assert.match(csv, /"Selected","2026-05-16"/);
  assert.match(csv, /"Previous","2026-04-16"/);
  const [png] = await Promise.all([
    page.waitForEvent('download'), page.getByRole('button', { name: 'Export Daily steps as PNG' }).click(),
  ]);
  const image = await readFile((await png.path())!);
  assert.equal(image.subarray(0, 8).toString('hex'), '89504e470d0a1a0a');

  await page.getByRole('button', { name: 'Customize', exact: true }).click();
  await page.getByRole('button', { name: 'Move Active minutes up' }).click();
  await page.getByRole('checkbox', { name: 'Active energy', exact: true }).uncheck();
  await page.getByRole('button', { name: 'Done', exact: true }).click();
  await page.reload();
  await page.locator('[data-chart="steps"] canvas').waitFor();
  assert.equal(await page.locator('[data-chart]').first().getAttribute('data-chart'), 'active-minutes');
  assert.equal(await page.locator('[data-chart="active-calories"]').count(), 0);

  await page.getByRole('button', { name: 'Custom', exact: true }).click();
  await page.locator('#from').fill('2024-01-03');
  await page.locator('#to').fill('2024-01-01');
  await page.getByRole('button', { name: 'Apply range' }).click();
  await page.getByText('Choose an ordered date range', { exact: false }).waitFor();
  await page.locator('#from').fill('2024-01-01');
  await page.locator('#to').fill('2024-01-03');
  await page.getByRole('button', { name: 'Apply range' }).click();
  await page.locator('[data-chart="steps"]').getByText('Missing in this range · Steps').waitFor();
  assert.deepEqual(errors, []);
  assert.deepEqual(outgoing, []);

  const phone = await browser.newPage({ viewport: { width: 390, height: 980 }, isMobile: true, hasTouch: true, colorScheme: 'light' });
  await phone.goto(origin);
  await phone.locator('[data-chart="weight"] canvas').first().waitFor();
  assert.equal(await phone.evaluate(() => document.documentElement.scrollWidth), 390);
  if (screenshotDir) await phone.screenshot({ path: screenshotDir + '/phone-light.png' });
  await phone.getByRole('button', { name: 'Switch to dark theme' }).click();
  await phone.locator('[data-chart="weight"] canvas').first().waitFor();
  if (screenshotDir) await phone.screenshot({ path: screenshotDir + '/phone-dark.png' });
});
