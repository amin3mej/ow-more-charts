import assert from 'node:assert/strict';
import { readdirSync } from 'node:fs';
import { test } from 'node:test';
import { runChart, type Chart } from '../src/chart.ts';
import { emptyData, shift, type Query, type Workout } from '../src/data.ts';
import { monthlySteps } from '../src/monthly-steps.ts';
import { nativeGeometry } from '../src/native-geometry.ts';
import { defaultPersonal, includeWeightGoals, type Goal } from '../src/personal-config.ts';
import { fitProjection, metricReadings, projectionPlot } from '../src/projections.ts';
import { drift } from '../src/training.ts';
import { parseHevy } from '../server/hevy.ts';
import { parsePersonal } from '../server/personal-config.ts';
import { oneDevice, query as original } from './fixtures.ts';

const definitions = await Promise.all(readdirSync(new URL('../src/charts/', import.meta.url)).filter(file => file.endsWith('.ts'))
  .map(async file => (await import(new URL('../src/charts/' + file, import.meta.url).href)).default as Chart));
const chart = (id: string) => definitions.find(item => item.id === id)!;
const start = original.from;
const day = (i: number) => shift(start, i);
const q: Query = { ...original, to: day(6), zone: 'UTC', personal: { ...defaultPersonal,
  weeklyPlan: [{ date: start, km: 22 }], longRunTargets: [{ date: day(2), km: 16 }],
  maxHrBpm: 180, sleepNeedHours: 8, resultDates: [day(2)], weightGoalsKg: [70],
} };
const near = (actual: number | null | undefined, expected: number) => {
  assert.ok(typeof actual === 'number' && Math.abs(actual - expected) < 1e-7, `${actual} differs from ${expected}`);
};

function run(i: number, km: number, minutes: number, hr: number): Workout {
  const start_time = day(i) + 'T08:00:00Z';
  return { type: 'running', start_time, end_time: new Date(Date.parse(start_time) + minutes * 60000).toISOString(),
    duration_seconds: minutes * 60, distance_meters: km * 1000, avg_heart_rate_bpm: hr,
    hr_zones: { zones: [{ zone: 2, seconds: minutes * 30 }] } };
}
function fixture() {
  const data = oneDevice();
  const long = run(2, 14, 70, 139);
  long.laps = [0, 1].map(i => ({ start_time: new Date(Date.parse(long.start_time) + i * 35 * 60000).toISOString(),
    elapsed_seconds: 2100, distance_meters: 7000, avg_heart_rate: 140 + i * 4 }));
  data.workouts = [run(-7, 20, 60, 130), run(0, 8, 48, 130), long];
  const firstSleep = data.sleep[0];
  data.sleep = Array.from({ length: 35 }, (_, i) => ({
    ...firstSleep, date: day(i - 28), start_time: day(i - 29) + 'T23:00:00Z', zone_offset: '+00:00',
    duration_minutes: i === 29 ? 480 : i === 30 ? 360 : 420,
    avg_respiratory_rate: i === 34 ? 17 : 14, avg_spo2_percent: i === 34 ? 92 : 96,
  }));
  data.recovery = Array.from({ length: 35 }, (_, i) => ({ date: day(i - 28), resting_heart_rate_bpm: i === 34 ? 65 : 60,
    avg_hrv_rmssd_ms: null, avg_spo2_percent: null }));
  data.body = data.body.filter(row => !['heart_rate_variability_sdnn', 'weight'].includes(row.type));
  data.body.push(...Array.from({ length: 35 }, (_, i) => ({
    timestamp: day(i - 28) + 'T00:00:00Z', type: 'heart_rate_variability_sdnn' as const, value: i < 28 ? 50 : 45,
  })));
  data.body.push(...Array.from({ length: 7 }, (_, i) => ({
    timestamp: day(i * 2 - 12) + 'T00:00:00Z', type: 'weight' as const, value: 80 - i,
  })));
  data.gym = [{ date: day(2), sets: [{ lift: 'Row', kg: 30, reps: 6 }, { lift: 'Row', kg: 32, reps: 5 }] }];
  return data;
}

const checked: Record<string, () => void> = {
  'running-plan': () => {
    const plot = chart('running-plan').transform(fixture(), q);
    assert.deepEqual(plot.rows[0].values.slice(0, 3), [22, 22, 22]);
    near(plot.rows[0].values[3], 10);
    assert.equal(plot.rows[0].values[4], 0);
    assert.equal(plot.status?.tone, 'green');
  },
  'long-run-cap': () => {
    const plot = chart('long-run-cap').transform(fixture(), q);
    assert.deepEqual(plot.rows[2].values, [14, 22, 16]);
    assert.equal(plot.status?.tone, 'amber');
  },
  'easy-pace': () => {
    const plot = chart('easy-pace').transform(fixture(), q);
    assert.deepEqual(plot.rows[0].values, [360, 270]);
    assert.deepEqual(plot.rows[2].values, [300, 300]);
  },
  'long-run-drift': () => near(chart('long-run-drift').transform(fixture(), q).rows[2].values[0], (144 / 140 - 1) * 100),
  'resting-baseline': () => {
    const plot = chart('resting-baseline').transform(fixture(), q);
    assert.deepEqual(plot.rows.at(-1)?.values, [65, 60, 65, 1]);
    assert.equal(plot.status?.tone, 'red');
  },
  'sdnn-baseline': () => assert.deepEqual(chart('sdnn-baseline').transform(fixture(), q).rows.at(-1)?.values, [45, 50, 50]),
  'weight-goals': () => {
    const plot = chart('weight-goals').transform(fixture(), q);
    assert.deepEqual(plot.rows[0].values, [74, 77]);
    assert.deepEqual(plot.rows[1].values, [null, null]);
    assert.equal(plot.guides?.[0].value, 70);
  },
  'training-load': () => near(chart('training-load').transform(fixture(), q).rows.at(-1)?.values[0],
    4 * (48 * 130 + 70 * 139) / (60 * 130 + 48 * 130 + 70 * 139)),
  'pre-run-sleep': () => assert.deepEqual(chart('pre-run-sleep').transform(fixture(), q).rows, [{ label: day(2), values: [8, 6] }]),
  'race-predictions': () => {
    const row = chart('race-predictions').transform(fixture(), q).rows[0];
    assert.equal(row.values[0], 70);
    near(row.values[1], 70 * (21097.5 / 14000) ** 1.06);
    near(row.values[3], 70 * (50000 / 14000) ** 1.06);
  },
  'gym-consistency': () => assert.deepEqual(chart('gym-consistency').transform(fixture(), q).rows[0].values, [1]),
  'gym-top-set': () => assert.deepEqual(chart('gym-top-set').transform(fixture(), q).rows[2].values, [180]),
  'bedtime-variability': () => near(chart('bedtime-variability').transform(fixture(), q).rows.at(-1)?.values[0], 0),
  'weekly-active': () => {
    const data = fixture();
    data.activity[1].intensity_minutes = { moderate: 20, vigorous: 10 };
    data.activity[2].intensity_minutes = { moderate: 0, vigorous: 0 };
    const plot = chart('weekly-active').transform(data, q);
    assert.deepEqual(plot.rows[0].values, [90, 40]);
    assert.equal(plot.guides?.[0].value, 150);
  },
  'monthly-running-pace': () => assert.deepEqual(chart('monthly-running-pace').transform(fixture(), q).rows,
    [{ label: '2025-01', values: [5.5] }]),
  'weekly-hr-zones': () => {
    const data = fixture();
    data.workouts[2].hr_zones!.zones.push({ zone: 4, seconds: 0 });
    const plot = chart('weekly-hr-zones').transform(data, { ...q, to: day(8) });
    assert.deepEqual(plot.rows, [{ label: day(0), values: [59, 0] }, { label: day(7), values: [null, null] }]);
  },
  'sleep-debt': () => {
    const data = fixture();
    data.sleep = data.sleep.filter(row => row.date !== day(1));
    const plot = chart('sleep-debt').transform(data, q);
    assert.deepEqual(plot.rows.slice(0, 3).map(row => row.values[0]), [1, null, 3]);
    assert.equal(plot.coverage?.[0].observed, 6);
  },
  'training-streaks': () => {
    const data = fixture();
    data.workouts.push(run(3, 4, 20, 125));
    assert.deepEqual(chart('training-streaks').transform(data, q).rows.slice(0, 4).map(row => row.values),
      [[1, null], [null, null], [1, 1], [2, 0]]);
  },
  'zone-two': () => assert.deepEqual(chart('zone-two').transform(fixture(), q).rows[0].values, [59]),
  'weekly-types': () => assert.deepEqual(chart('weekly-types').transform(fixture(), q).rows[0].values, [2]),
  'overnight-oxygen': () => assert.deepEqual(chart('overnight-oxygen').transform(fixture(), q).rows.at(-1)?.values, [92, 96, 94, 1]),
  'overnight-breathing': () => assert.deepEqual(chart('overnight-breathing').transform(fixture(), q).rows.at(-1)?.values, [17, 14, 16, 1]),
};

test('each new chart has a hand-checked transform fixture', () => {
  assert.deepEqual(definitions.filter(item => item.order >= 300).map(item => item.id).sort(), Object.keys(checked).sort());
});
for (const [id, verify] of Object.entries(checked)) {
  test(id + ' · hand-checked formula', verify);
  test(id + ' · empty source', () => {
    const plot = chart(id).transform(emptyData(), q);
    assert.ok(plot.missing.length);
    assert.ok(plot.rows.every(row => row.values[0] == null));
  });
}

test('drift withholds a split with a crossing lap, pace change or gap', () => {
  const workout = fixture().workouts[2];
  near(drift(workout, 0.05), 144 / 140 - 1);
  assert.equal(drift({ ...workout, laps: [{ ...workout.laps![0], elapsed_seconds: 2400 }, workout.laps![1]] }, 0.05), null);
  assert.equal(drift({ ...workout, laps: [workout.laps![0], { ...workout.laps![1], distance_meters: 6000 }] }, 0.05), null);
  assert.equal(drift({ ...workout, laps: [workout.laps![0], { ...workout.laps![1], start_time: day(2) + 'T08:36:00Z' }] }, 0.05), null);
});

test('an ambiguous race date and an unset max HR withhold estimates', () => {
  const data = fixture();
  data.workouts.push(run(2, 3, 15, 144));
  assert.deepEqual(chart('race-predictions').transform(data, q).rows, []);
  assert.ok(chart('training-load').transform(data, { ...q, personal: defaultPersonal }).missing.includes('Configured max HR'));
});

test('baseline history and sparse values remain distinct on the native timeline', () => {
  const plot = chart('weight-goals').transform(fixture(), q);
  const geometry = nativeGeometry(plot);
  assert.equal(geometry.series[0].points.length, 1);
  assert.deepEqual(geometry.detail.segments.Weight, []);
  assert.ok(geometry.detail.markers.includes('Weight'));
  assert.equal(geometry.series[0].points[0].at, Date.parse(start));
});

test('partial monthly steps uses matched calendar cutoffs and real recorded days', () => {
  const data = emptyData();
  data.activity = [['2025-02-01', 5], ['2025-02-02', 15], ['2025-02-20', 500],
    ['2025-03-01', 0], ['2025-03-02', 30], ['2025-03-03', null]].map(([date, steps]) =>
    ({ date: String(date), steps: steps as number | null, active_minutes: null, active_calories_kcal: null }));
  assert.deepEqual(monthlySteps(data, { from: '2025-03-02', to: '2025-03-03', zone: 'UTC' }),
    [{ month: '2025-03', through: '2025-03-03', partial: true, count: 2, days: 3, priorCount: 2, priorDays: 3, avg: 15, priorAvg: 10, change: 50 }]);
});

test('4/8/12-week robust fits resist an outlier and compute directed weekly rate', () => {
  const rows = Array.from({ length: 12 }, (_, i) => ({ date: day(i * 7 - 77), value: 81 - i }));
  rows.splice(6, 1, { date: rows[6].date, value: 180 });
  const goal: Goal = { metric: 'weight', target: 64, by: day(28), direction: 'at-most' };
  for (const span of [4, 8, 12] as const) {
    const fit = fitProjection(rows, day(0), goal, span)!;
    near(fit.slope, -1);
    near(fit.needed, -1.5);
    near(fit.due?.center, 66);
    assert.ok(fit.due!.low <= fit.due!.center && fit.due!.high >= fit.due!.center);
    assert.equal(fit.direction, 'toward target');
    const plot = projectionPlot(rows, day(0), goal, 'kg', fit);
    assert.equal(plot.rows.at(-1)?.label, day(42));
    assert.equal(fit.dates?.estimate, day(42));
    assert.equal(plot.rows.at(-1)?.values[0], null);
  }
  assert.equal(fitProjection(rows.slice(-2), day(0), goal, 4), null);
  assert.equal(fitProjection(rows, day(0), { ...goal, by: day(-1) }, 12)?.needed, null);
  assert.equal(fitProjection(rows, day(0), { ...goal, direction: 'at-least' }, 12)?.direction, 'away from target');
});

test('private settings and optional Hevy projection reject malformed input', () => {
  assert.deepEqual(parsePersonal({}).weeklyPlan, []);
  assert.throws(() => parsePersonal({ weeklyPlan: [{ date: day(1), km: 20 }] }), /Invalid personal/);
  assert.throws(() => parsePersonal({ easyHrBpm: [140, 125] }), /Invalid personal/);
  assert.throws(() => parsePersonal({ targets: [{ metric: 'unknown', target: 70, by: day(7), direction: 'at-most' }] }), /Invalid personal/);
  assert.deepEqual(parseHevy([{ date: day(0), sets: [{ lift: ' Row ', kg: 20, reps: 5, notes: 'filtered' }] }]),
    [{ date: day(0), sets: [{ lift: 'Row', kg: 20, reps: 5 }] }]);
  assert.throws(() => parseHevy([{ date: day(0), sets: [{ lift: 'Row', kg: '20', reps: 5 }] }]), /Invalid/);
});


test('running ramp flags a partial week only after the cap is already crossed', () => {
  const data = fixture();
  const partial = { ...q, to: day(2) };
  assert.equal(chart('running-plan').transform(data, partial).rows[0].values[4], null);
  data.workouts.push(run(1, 1, 6, 130));
  assert.equal(chart('running-plan').transform(data, partial).rows[0].values[4], 1);
  assert.equal(chart('running-plan').transform(data, partial).status?.tone, 'red');
});


test('a future long-run target appears as a dated marker without assuming distance or cap', () => {
  const target = { date: day(42), km: 18 };
  const plot = chart('long-run-cap').transform(fixture(), { ...q, personal: { ...q.personal!, longRunTargets: [target] } });
  assert.deepEqual(plot.rows.at(-1), { label: target.date, values: [null, null, 18] });
});


test('goal projection without a deadline estimates the crossing instead of a due-date value', () => {
  const rows = [76, 74, 72, 70].map((value, i) => ({ date: day((i - 3) * 7), value }));
  const goal: Goal = { metric: 'weight', target: 65, direction: 'at-most' };
  const fit = fitProjection(rows, day(0), goal, 4)!;
  near(fit.slope, -2);
  assert.deepEqual(fit.dates, { estimate: day(18), optimistic: day(18), pessimistic: day(18) });
  assert.equal(fit.needed, null);
  assert.equal(fit.due, null);
});

test('flat and wrong-direction data leave the date unavailable', () => {
  const goal: Goal = { metric: 'weight', target: 65, direction: 'at-most', by: day(28) };
  for (const [values, direction] of [[[70, 70, 70], 'flat'], [[70, 71, 72], 'away from target']] as const) {
    const rows = values.map((value, i) => ({ date: day((i - 2) * 7), value }));
    const fit = fitProjection(rows, day(0), goal, 4)!;
    assert.equal(fit.direction, direction);
    assert.equal(fit.dates, null);
    assert.equal(fit.deadlineMiss, true);
  }
  const already = fitProjection([63, 64, 65].map((value, i) => ({ date: day((i - 2) * 7), value })), day(0), goal, 4)!;
  assert.equal(already.reached, true);
  assert.equal(already.needed, 0);
});

test('noisy sparse readings widen the crossing range and a shallow fit leaves distant dates unbounded', () => {
  const goal: Goal = { metric: 'long_run_km', target: 18, direction: 'at-least' };
  const sparse = [11, 13, 12, 14].map((value, i) => ({ date: day((i - 3) * 14), value }));
  const fit = fitProjection(sparse, day(0), goal, 8)!;
  assert.equal(fit.sparse, true);
  assert.ok(fit.dates!.optimistic! < fit.dates!.estimate!);
  assert.ok(!fit.dates!.pessimistic || fit.dates!.pessimistic > fit.dates!.estimate!);
  const slow = [11, 11.01, 11.02].map((value, i) => ({ date: day((i - 2) * 7), value }));
  assert.equal(fitProjection(slow, day(0), goal, 4)?.dates?.estimate, null);
});

test('monthly steps stops before the current day for a future filter', () => {
  const data = emptyData();
  data.activity = [{ date: '2025-03-01', steps: 100, active_minutes: null, active_calories_kcal: null },
    { date: '2025-03-11', steps: 900, active_minutes: null, active_calories_kcal: null }];
  const rows = monthlySteps(data, { from: '2025-03-01', to: '2025-04-01', today: '2025-03-11', zone: 'UTC' });
  assert.equal(rows.length, 1);
  assert.equal(rows[0].avg, 100);
  assert.equal(rows[0].partial, true);
  assert.equal(rows[0].through, '2025-03-10');
  assert.equal(monthlySteps(data, { from: '2025-03-01', to: '2025-04-01', today: '2025-03-31', zone: 'UTC' })[0].partial, true);
});

test('unknown prior distances and zero prior distance do not produce a running cap', () => {
  const data = fixture();
  data.workouts.push({ ...run(-6, 3, 18, 130), distance_meters: null });
  const weekly = chart('running-plan').transform(data, q);
  assert.deepEqual(weekly.rows[0].values, [22, 22, null, null, null]);
  assert.equal(weekly.status?.tone, 'neutral');
  assert.equal(chart('long-run-cap').transform(data, q).rows[2].values[1], null);

  data.workouts = [run(-7, 0, 15, 130), run(0, 8, 48, 130)];
  assert.deepEqual(chart('running-plan').transform(data, q).rows[0].values, [8, 22, null, null, null]);
});

test('incomplete current distances and an ongoing Sunday withhold below-cap status', () => {
  const data = fixture();
  const sunday = { ...q, today: q.to };
  assert.equal(chart('running-plan').transform(data, sunday).rows[0].values[4], null);
  data.workouts.push({ ...run(1, 3, 18, 130), distance_meters: null });
  const weekly = chart('running-plan').transform(data, q);
  assert.equal(weekly.rows[0].values[0], 22);
  assert.equal(weekly.rows[0].values[4], null);
  assert.match(weekly.missing.join(' '), /Distance for/);
});

test('adjacent body-fat observations stay as individual plotted points', () => {
  const data = fixture();
  data.body = [0, 1].map(i => ({ timestamp: day(i) + 'T00:00:00Z', type: 'body_fat_percentage', value: 19 - i }));
  const plot = chart('body-fat').transform(data, q);
  const geometry = nativeGeometry(plot);
  assert.equal(geometry.series[0].points.length, 2);
  assert.deepEqual(geometry.detail.segments['Body fat'], []);
  assert.ok(geometry.detail.markers.includes('Body fat'));
});

test('configured weight targets join explicit goals without duplicates, and projections exclude today', () => {
  const goals: Goal[] = [{ metric: 'weight', direction: 'at-most', target: 73, by: '2025-03-15' }];
  assert.deepEqual(includeWeightGoals(goals, [73, 70, 70]), [...goals, { metric: 'weight', direction: 'at-most', target: 70 }]);
  const data = fixture();
  data.body.push({ timestamp: day(1) + 'T08:00:00Z', type: 'weight', value: 50 });
  const provenance = { ...q, today: day(1) };
  const readings = metricReadings('weight', data, provenance);
  assert.ok(readings.rows.every(row => row.date < day(1)));
  const plot = runChart(chart('weight-goals'), data, provenance);
  assert.deepEqual(plot.rows.map(row => row.values[0]), [74]);
});
