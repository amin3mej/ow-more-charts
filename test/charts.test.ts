import assert from 'node:assert/strict';
import { readdirSync } from 'node:fs';
import { test } from 'node:test';
import { dailyStats, type Chart, type Row } from '../src/chart.ts';
import { emptyData, shift } from '../src/data.ts';
import { nativeGeometry } from '../src/native-geometry.ts';
import { oneDevice, query } from './fixtures.ts';

const definitions = await Promise.all(readdirSync(new URL('../src/charts/', import.meta.url))
  .filter(file => file.endsWith('.ts')).map(async file =>
    (await import(new URL('../src/charts/' + file, import.meta.url).href)).default as Chart));

const rows = (values: Row['values'][]) => values.map((value, i) => ({ label: shift(query.from, i), values: value }));
const hrvBand = [41.25 - Math.sqrt(700) / 8, 41.25 + Math.sqrt(700) / 8];
const handChecked: Record<string, Row[]> = {
  steps: rows([[8000, 6000, 6000], [9000, 7000, 7000], [null, 7000, 7000], [0, 5250, 5250]]),
  'active-minutes': rows([[40], [50], [null], [0]]),
  'active-calories': rows([[200], [300], [null], [0]]),
  'resting-heart-rate': rows([[57], [null], [61], [null]]),
  hrv: rows([[50, 40, 40], [null, ...hrvBand],
    [null, ...hrvBand], [null, ...hrvBand]]),
  'sleep-duration': rows([[7], [null], [6], [null]]),
  'sleep-stages': rows([[250, 80, 90, 30], [null, null, null, null], [null, null, null, null], [null, null, null, null]]),
  'sleep-clock': rows([[23, 30.5], [null, null], [25, 31.25], [null, null]]),
  'sleep-efficiency': rows([[90], [null], [80], [null]]),
  'sleep-hrv': [{ label: query.from, values: [7, 50] }],
  'workout-volume': [{ label: query.from, values: [45] }],
  'workout-distance': [{ label: query.from, values: [5] }],
  'workout-zones': [
    { label: query.from, values: [10, 20] }, { label: shift(query.from, 2), values: [null, null] },
  ],
  weight: rows([[73.2], [null], [null], [null]]),
  'body-fat': rows([[null], [null], [19], [null]]),
  'lean-mass': rows([[null], [null], [56.8], [null]]),
  height: rows([[175], [null], [null], [null]]),
  bmi: rows([[23.9], [null], [null], [null]]),
  'vo2-max': rows([[null], [null], [42.1], [null]]),
  'hrv-sdnn': rows([[36], [null], [null], [45]]),
  'respiratory-rate': rows([[null], [null], [15], [null]]),
  oxygen: rows([[97], [null], [98], [null]]),
  breathing: rows([[14], [null], [null], [null]]),
  weekday: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']
    .map((label, index) => ({ label, values: [[8000, 9000, null, 0, null, null, null][index]] })),
  'monthly-steps': [{ label: '2025-01', values: [21000 / 4, null, null, 4] }],
  'steps-streak': rows([[1], [2], [null], [0]]),
  coverage: rows([[5, 1, 1, 1, 1, 1], [1, 1, 0, 0, 0, 0], [4, 0, 1, 1, 1, 1], [2, 1, 0, 0, 0, 1]]),
};

test('every chart has a hand-checked fixture', () => {
  assert.deepEqual(definitions.filter(chart => chart.order < 300).map(chart => chart.id).sort(), Object.keys(handChecked).sort());
});
for (const chart of definitions.filter(chart => chart.order < 300)) {
  test(chart.id + ' · one device, gaps and zero readings', () => {
    const fixture = oneDevice();
    const actual = chart.transform(fixture, query);
    assert.deepEqual(actual.rows, handChecked[chart.id]);
    assert.deepEqual(actual.missing, []);
    assert.deepEqual(fixture, oneDevice(), 'transform must not mutate data');
  });
  test(chart.id + ' · empty dataset', () => {
    const plot = chart.transform(emptyData(), query);
    if (chart.id === 'coverage') {
      assert.deepEqual(plot.rows, rows(Array.from({ length: 4 }, () => [0, 0, 0, 0, 0, 0])));
    } else if (chart.id === 'monthly-steps') {
      assert.deepEqual(plot.rows[0].values, [null, null, null, 0]);
    } else {
      assert.ok(plot.missing.length > 0);
      assert.ok(plot.rows.every(row => row.values.every(value => value === null)));
    }
  });
}

test('HRV baseline excludes today and needs seven prior daily readings', () => {
  const data = oneDevice();
  data.recovery.shift();
  const chart = definitions.find(chart => chart.id === 'hrv')!;
  assert.deepEqual(chart.transform(data, query).rows[0].values, [50, null, null]);
});

test('sleep and HRV distinguishes unmatched dates from absent metrics', () => {
  const data = oneDevice();
  data.recovery.at(-2)!.avg_hrv_rmssd_ms = null;
  data.recovery.at(-2)!.date = shift(query.from, 1);
  data.recovery.at(-2)!.avg_hrv_rmssd_ms = 50;
  const chart = definitions.find(chart => chart.id === 'sleep-hrv')!;
  assert.deepEqual(chart.transform(data, query).missing, ['Sleep and RMSSD recorded on matching dates']);
});

test('workout weekly buckets retain a week with missing measurements', () => {
  const chart = definitions.find(chart => chart.id === 'workout-distance')!;
  assert.deepEqual(chart.transform(oneDevice(), { ...query, to: shift(query.to, 11) }).rows, [
    { label: '2025-01-06', values: [5] }, { label: '2025-01-13', values: [null] },
    { label: '2025-01-20', values: [null] },
  ]);
});


test('daily stats ignore missing days and use the newest observed reading', () => {
  const chart = definitions.find(chart => chart.id === 'hrv-sdnn')!;
  assert.deepEqual(dailyStats(chart.transform(oneDevice(), query)), {
    latest: { day: '2025-01-09', value: 45 }, low: 36, high: 45, days: 2,
  });
  assert.equal(dailyStats(chart.transform(emptyData(), query)), undefined);
});

test('a sparse trend keeps visible dots on long date ranges', () => {
  const chart = definitions.find(chart => chart.id === 'weight')!;
  const plot = chart.transform(oneDevice(), { ...query, from: shift(query.from, -90) });
  const { series, detail } = nativeGeometry(plot);
  assert.equal(series[0].points.length, 1);
  assert.ok(detail.markers.includes('Body weight'));
  assert.equal(series[0].points[0].at, Date.parse(query.from));
});

test('a device with RMSSD and weight cannot supply SDNN or BMI', () => {
  const data = oneDevice();
  data.body = data.body.filter(row => row.type === 'weight' || row.type === 'height');
  for (const id of ['hrv-sdnn', 'bmi']) {
    const chart = definitions.find(chart => chart.id === id)!;
    assert.equal(chart.transform(data, query).missing.length, 1);
  }
});


test('weight and body-fat readings do not supply unreported lean mass', () => {
  const data = oneDevice();
  data.body = data.body.filter(row => row.type !== 'lean_body_mass');
  const plot = definitions.find(chart => chart.id === 'lean-mass')!.transform(data, query);
  assert.deepEqual(plot.missing, ['Lean body mass']);
  assert.ok(plot.rows.every(row => row.values[0] === null));
});
