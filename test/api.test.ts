import assert from 'node:assert/strict';
import { test } from 'node:test';
import { getDataset, requestDetails } from '../server/open-wearables.ts';
import { clockHour, localDay, previous, validRange } from '../src/data.ts';
import { csv } from '../src/exports.ts';
import { query, oneDevice } from './fixtures.ts';

const connection = { base: 'https://example.invalid/prefix', key: 'synthetic-test-value',
  userId: '00000000-0000-4000-8000-000000000001' };
const page = (data: unknown[], cursor: string | null = null) =>
  Response.json({ data, pagination: { has_more: cursor !== null, next_cursor: cursor } });

test('pagination uses the same date window, header and opaque cursor', async () => {
  const records = oneDevice().activity;
  const request: typeof fetch = async (input, options) => {
    const url = new URL(String(input));
    assert.equal(url.pathname, '/prefix/api/v1/users/' + connection.userId + '/summaries/activity');
    assert.equal(url.searchParams.get('start_date'), query.from);
    assert.equal(url.searchParams.get('end_date'), query.to);
    assert.equal(new Headers(options?.headers).get('X-Open-Wearables-API-Key'), connection.key);
    assert.equal(options?.redirect, 'error');
    const cursor = url.searchParams.get('cursor');
    if (cursor === null) return page([{ ...records[0], source: { device_id: 'synthetic-device' } }], 'opaque/=+');
    assert.equal(cursor, 'opaque/=+');
    return page(records.slice(1));
  };
  const result = await getDataset(['activity'], query, connection, request);
  assert.deepEqual(result.errors, {});
  assert.deepEqual(result.data.activity, records);
});

test('a repeated cursor and failed series produce dataset errors with partial results', async () => {
  const result = await getDataset(['activity', 'body', 'recovery'], query, connection, async input => {
    const url = new URL(String(input));
    if (url.pathname.endsWith('/activity')) return page([], 'repeated');
    if (url.pathname.endsWith('/timeseries')) return new Response('not returned to UI', { status: 403 });
    return page(oneDevice().recovery);
  });
  assert.deepEqual(result.errors, {
    activity: 'Open Wearables returned a missing or repeated cursor.',
    body: 'Open Wearables returned HTTP 403.',
  });
  assert.equal(result.data.recovery.length, 9);
  assert.deepEqual(result.data.activity, []);
});

test('body and workouts use documented resolution, source selection and expansions', () => {
  const body = requestDetails('body', query);
  assert.equal(body.path, 'timeseries');
  assert.equal(body.parameters.get('start_time'), query.from);
  assert.equal(body.parameters.get('end_time'), query.to);
  assert.equal(body.parameters.get('resolution'), '1day');
  assert.equal(body.parameters.get('source_selection'), 'per_period');
  assert.deepEqual(body.parameters.getAll('types'), [
    'weight', 'body_fat_percentage', 'height', 'body_mass_index', 'lean_body_mass', 'vo2_max',
    'heart_rate_variability_sdnn', 'respiratory_rate',
  ]);
  const workouts = requestDetails('workouts', query);
  assert.equal(workouts.path, 'events/workouts');
  assert.equal(workouts.parameters.get('start_date'), '2025-01-05');
  assert.equal(workouts.parameters.get('end_date'), '2025-01-10');
  assert.equal(workouts.parameters.get('include'), 'zones');
  assert.equal(workouts.parameters.get('source_selection'), 'per_session');
});

test('workout rows are deduplicated and identifiers are removed before delivery', async () => {
  const workout = { ...oneDevice().workouts[0], id: 'synthetic-workout', source: { device_id: 'synthetic-device' } };
  const data = await getDataset(['workouts'], query, connection, async () => page([workout, workout]));
  assert.deepEqual(data.data.workouts, oneDevice().workouts.slice(0, 1));
});

test('date arithmetic preserves local dates across DST and rejects invalid ranges', () => {
  assert.equal(localDay('2025-03-30T22:30:00Z', 'Europe/Amsterdam'), '2025-03-31');
  assert.equal(clockHour('2025-03-30T01:30:00Z', null, 'Europe/Amsterdam'), 3.5);
  assert.equal(clockHour('2025-03-30T01:30:00Z', '+05:30', 'UTC'), 7);
  assert.deepEqual(previous(query), { from: '2025-01-02', to: '2025-01-05' });
  assert.equal(validRange({ from: '2025-02-30', to: query.to }), false);
  assert.equal(validRange({ from: query.to, to: query.from }), false);
  assert.equal(validRange({ from: query.from, to: '2026-01-08' }), false);
});

test('CSV preserves actual comparison dates and leaves missing values blank', () => {
  const result = csv(
    { unit: 'min', names: ['Zone 1'], rows: [{ label: '2025-01-08', values: [0] }], missing: [] },
    { unit: 'min', names: ['Zone 2'], rows: [{ label: '2025-01-04', values: [2] }], missing: [] },
  );
  assert.equal(result, '"Period","Date or bucket","Zone 1","Zone 2"\r\n"Selected","2025-01-08",0,\r\n"Previous","2025-01-04",,2\r\n');
});


test('body series exposes only the requested metrics and chart fields', async () => {
  const records = oneDevice().body;
  const result = await getDataset(['body'], query, connection, async () => page([
    ...records.map(row => ({ ...row, source: { device_id: 'synthetic-source' } })),
    { type: 'heart_rate', timestamp: records[0].timestamp, value: 80 },
  ]));
  assert.deepEqual(result.data.body, records);
});
