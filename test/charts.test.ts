import assert from 'node:assert/strict';
import { readdirSync } from 'node:fs';
import { test } from 'node:test';
import { coverageText, dailyStats, runChart, type Chart, type Row } from '../src/chart.ts';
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
  'weekly-steps': [{ label: query.from, values: [17000] }],
  'weekday-weekend': [{ label: 'Weekday', values: [17000 / 3] }, { label: 'Weekend', values: [null] }],
  'step-extremes': [
    { label: 'Highest · 2025-01-07', values: [9000] },
    { label: 'Highest · 2025-01-06', values: [8000] },
    { label: 'Highest · 2025-01-09', values: [0] },
    { label: 'Lowest · 2025-01-09', values: [0] },
    { label: 'Lowest · 2025-01-06', values: [8000] },
    { label: 'Lowest · 2025-01-07', values: [9000] },
  ],
  'month-in-review': [
    { label: 'Mean steps/day', values: [5250, null, null] },
    { label: 'Active minutes', values: [100, null, null] },
    { label: 'Workouts', values: [2, null, null] },
    { label: 'Recorded running km', values: [null, null, null] },
    { label: 'Mean sleep hours', values: [6.5, null, null] },
    { label: 'Weight change (kg)', values: [null, null, null] },
  ],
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

test('completed-day policy keeps the partial point out of step means, coverage and primary geometry', () => {
  const steps = definitions.find(chart => chart.id === 'steps')!;
  const fixture = oneDevice();
  fixture.activity.at(-1)!.steps = 100;
  const plot = runChart(steps, fixture, { ...query, today: query.to, completeThrough: '2025-01-07' });
  assert.deepEqual(plot.rows.map(row => row.values), [
    [8000, 6000, 6000, null], [9000, 7000, 7000, null], [null, null, null, null], [null, null, null, 100],
  ]);
  assert.equal(plot.coverage?.[0] && coverageText(plot.coverage[0]), 'Steps · 2 of 2 days');
  assert.match(plot.notes!.join(' '), /Unfinished days excluded.*Today so far/);
  assert.deepEqual(nativeGeometry(plot).detail.muted, ['Today so far']);
  assert.equal(dailyStats(plot)?.latest.value, 9000);
});

test('every chart handles a filter containing only unfinished days', () => {
  for (const chart of definitions) {
    const plot = runChart(chart, oneDevice(), { ...query, from: query.to, today: query.to });
    assert.match(plot.notes!.join(' '), /Unfinished days excluded/);
  }
});

test('weekday and weekend means flag sparse readings without treating an unrecorded day as zero', () => {
  const chart = definitions.find(item => item.id === 'weekday-weekend')!;
  const data = oneDevice();
  data.activity.push({ date: '2025-01-12', steps: 1400, active_minutes: null, active_calories_kcal: null });
  const plot = runChart(chart, data, { ...query, to: '2025-01-12' });
  assert.deepEqual(plot.rows, [{ label: 'Weekday', values: [17000 / 3] }, { label: 'Weekend', values: [1400] }]);
  assert.equal(coverageText(plot.coverage![1]), 'Weekend · 1 of 2 days · sparse mean');
});

test('month in review compares the same number of completed calendar days', () => {
  const chart = definitions.find(item => item.id === 'month-in-review')!;
  const data = oneDevice();
  data.activity.push(
    { date: '2024-12-06', steps: 2000, active_minutes: 30, active_calories_kcal: null },
    { date: '2024-12-08', steps: 100000, active_minutes: 200, active_calories_kcal: null },
  );
  const plot = runChart(chart, data, { ...query, today: '2025-01-08' });
  assert.deepEqual(plot.table?.columns, ['Metric', 'Through 2025-01-07', 'Through 2024-12-07', 'Change']);
  assert.deepEqual(plot.rows[0].values, [7000, 2000, 5000]);
  assert.deepEqual(plot.rows[1].values, [100, 30, 70]);
});
