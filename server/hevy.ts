import { readFile } from 'node:fs/promises';
import { validRange, type Dataset, type GymWorkout, type Query } from '../src/data.ts';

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

export async function attachGym(dataset: Dataset, query: Query, file: string | undefined) {
  if (!file) return;
  try {
    dataset.data.gym = parseHevy(JSON.parse(await readFile(file, 'utf8')))
      .filter(row => row.date >= query.from && row.date <= query.to);
  } catch {
    dataset.errors.gym = 'Could not load normalized Hevy workout data.';
  }
}
