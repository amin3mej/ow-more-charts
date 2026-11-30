import { readFile } from 'node:fs/promises';
import { localDay, validRange, type Dataset, type GymWorkout, type Query } from '../src/data.ts';

export function parseHevy(input: unknown): GymWorkout[] {
  if (!Array.isArray(input) || input.length > 20000) throw new Error('Invalid normalized Hevy workout file.');
  const rows: GymWorkout[] = [];
  for (const row of input) {
    if (typeof row?.date !== 'string' || !validRange({ from: row.date, to: row.date }) || !Array.isArray(row.sets) || row.sets.length > 500) {
      throw new Error('Invalid normalized Hevy workout file.');
    }
    const sets: GymWorkout['sets'] = [];
    for (const set of row.sets) {
      if (typeof set?.lift !== 'string' || !set.lift.trim() || set.lift.length > 120 ||
          typeof set.kg !== 'number' || !Number.isFinite(set.kg) || set.kg < 0 ||
          !Number.isSafeInteger(set.reps) || set.reps < 1) throw new Error('Invalid normalized Hevy workout file.');
      sets.push({ lift: set.lift.trim(), kg: set.kg, reps: set.reps });
    }
    rows.push({ date: row.date, sets });
  }
  return rows;
}

export async function attachGym(dataset: Dataset, query: Query,
  source: { file?: string; apiEnabled?: boolean; apiKey?: string }, request: typeof fetch = fetch) {
  if (source.apiEnabled) {
    try {
      if (!source.apiKey) throw new Error('Hevy API key missing.');
      dataset.data.gym = await fetchHevy(query, source.apiKey, request);
      return;
    } catch {
      dataset.errors.gym = 'Could not load Hevy API workout data.';
    }
  }
  if (!source.file) return;
  try {
    dataset.data.gym = parseHevy(JSON.parse(await readFile(source.file, 'utf8')))
      .filter(row => row.date >= query.from && row.date <= query.to);
    if (dataset.errors.gym) dataset.errors.gym += ' Showing the local export.';
  } catch {
    dataset.errors.gym = 'Could not load normalized Hevy workout data.';
  }
}

type HevyWorkout = {
  id?: string;
  start_time: string;
  exercises: { title?: string; sets?: { type: string; weight_kg: number | null; reps: number | null }[] }[];
};

export async function fetchHevy(query: Query, key: string, request: typeof fetch = fetch): Promise<GymWorkout[]> {
  const signal = AbortSignal.timeout(15_000);
  const recorded = new Map<string, GymWorkout>();
  for (let page = 1; page <= 200; page++) {
    const url = new URL('https://api.hevyapp.com/v1/workouts');
    url.search = new URLSearchParams({ page: String(page), pageSize: '10' }).toString();
    const response = await request(url, { headers: { 'api-key': key, Accept: 'application/json' }, redirect: 'error', signal });
    if (!response.ok) throw new Error('Hevy API request failed.');
    const result = await response.json() as { page: number; page_count: number; workouts: HevyWorkout[] };
    if (result.page !== page || !Number.isInteger(result.page_count) || result.page_count < 0 ||
      (result.page_count === 0 && (page !== 1 || result.workouts?.length !== 0)) ||
      !Array.isArray(result.workouts) || result.workouts.length > 10) {
      throw new Error('Invalid Hevy workout page.');
    }
    for (const workout of result.workouts) {
      if (!workout?.id || !Number.isFinite(Date.parse(workout.start_time)) || !Array.isArray(workout.exercises)) {
        throw new Error('Invalid Hevy workout.');
      }
      const date = localDay(workout.start_time, query.zone);
      if (date < query.from || date > query.to || recorded.has(workout.id)) continue;
      const sets = workout.exercises.flatMap(exercise => {
        const lift = exercise?.title?.trim();
        if (!lift || !Array.isArray(exercise.sets)) return [];
        return exercise.sets.flatMap(set => {
          if (!set || !['normal', 'failure', 'dropset'].includes(set.type) ||
            set.weight_kg == null || !Number.isFinite(set.weight_kg) || set.weight_kg < 0 ||
            set.reps == null || !Number.isSafeInteger(set.reps) || set.reps < 1) return [];
          return [{ lift, kg: set.weight_kg, reps: set.reps }];
        });
      });
      recorded.set(workout.id, { date, sets });
    }
    if (page >= result.page_count) return [...recorded.values()];
  }
  throw new Error('Hevy workout history exceeded the page limit.');
}
