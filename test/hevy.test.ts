import assert from 'node:assert/strict';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { attachGym, fetchHevy } from '../server/hevy.ts';
import { emptyData, type Dataset } from '../src/data.ts';
import { query } from './fixtures.ts';

const session = {
  id: 'fixture-session', start_time: '2025-01-05T23:15:00Z', description: 'fixture note',
  exercises: [{ title: 'Row', sets: [
    { type: 'warmup', weight_kg: 50, reps: 10 },
    { type: 'normal', weight_kg: 30, reps: 8 },
    { type: 'dropset', weight_kg: 0, reps: 4 },
    { type: 'failure', weight_kg: 20, reps: null },
  ] }],
};

test('Hevy pages deduplicate by ID and project only local dates and weighted working sets', async () => {
  const seen: number[] = [];
  const result = await fetchHevy(query, 'fixture-key', async (input, options) => {
    const url = new URL(String(input));
    const page = Number(url.searchParams.get('page'));
    seen.push(page);
    assert.equal(url.origin, 'https://api.hevyapp.com');
    assert.equal(url.pathname, '/v1/workouts');
    assert.equal(url.searchParams.get('pageSize'), '10');
    assert.equal(new Headers(options?.headers).get('api-key'), 'fixture-key');
    assert.equal(options?.redirect, 'error');
    return Response.json({ page, page_count: 2, workouts: page === 1 ? [session] : [
      session, { ...session, id: 'fixture-older', start_time: '2025-01-05T09:00:00Z' },
      { ...session, id: 'fixture-bodyweight', start_time: '2025-01-07T08:30:00Z', exercises: [] },
    ] });
  });
  assert.deepEqual(seen, [1, 2]);
  assert.deepEqual(result, [
    { date: '2025-01-06', sets: [{ lift: 'Row', kg: 30, reps: 8 }, { lift: 'Row', kg: 0, reps: 4 }] },
    { date: '2025-01-07', sets: [] },
  ]);
});

test('Hevy API stays off by default and a failed page falls back to the private export', async t => {
  const temp = await mkdtemp(join(tmpdir(), 'ow-hevy-fixture-'));
  t.after(() => rm(temp, { recursive: true, force: true }));
  const file = join(temp, 'gym.json');
  const exported = [{ date: query.from, sets: [{ lift: 'Press', kg: 20, reps: 10 }] }];
  await writeFile(file, JSON.stringify(exported));

  const disabled: Dataset = { data: emptyData(), errors: {} };
  let called = false;
  await attachGym(disabled, query, { file, apiKey: 'fixture-key' }, async () => {
    called = true;
    return new Response(null, { status: 500 });
  });
  assert.equal(called, false);
  assert.deepEqual(disabled.data.gym, exported);
  assert.deepEqual(disabled.errors, {});

  const fallback: Dataset = { data: emptyData(), errors: {} };
  await attachGym(fallback, query, { file, apiKey: 'fixture-key', apiEnabled: true }, async input => {
    const page = Number(new URL(String(input)).searchParams.get('page'));
    return page === 1 ? Response.json({ page, page_count: 2, workouts: [session] })
      : new Response(null, { status: 429 });
  });
  assert.deepEqual(fallback.data.gym, exported);
  assert.equal(fallback.errors.gym, 'Could not load Hevy API workout data. Showing the local export.');
});

test('a successful empty Hevy API response is authoritative', async () => {
  const dataset: Dataset = { data: emptyData(), errors: {} };
  await attachGym(dataset, query, { apiEnabled: true, apiKey: 'fixture-key', file: '/missing-fixture' },
    async () => Response.json({ page: 1, page_count: 0, workouts: [] }));
  assert.deepEqual(dataset.data.gym, []);
  assert.deepEqual(dataset.errors, {});
});
