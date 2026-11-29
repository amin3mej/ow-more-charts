import { readFile } from 'node:fs/promises';
import { defaultPersonal, projectionMetrics, type PersonalConfig, type Target } from '../src/personal-config.ts';
import { validRange } from '../src/data.ts';

const positive = (value: unknown): value is number =>
  typeof value === 'number' && Number.isFinite(value) && value > 0;
const date = (value: unknown): value is string =>
  typeof value === 'string' && validRange({ from: value, to: value });
const targets = (value: unknown, monday: boolean): value is Target[] =>
  Array.isArray(value) && new Set(value.map(row => row?.date)).size === value.length && value.every(row =>
    date(row?.date) && positive(row.km) && (!monday || new Date(row.date).getUTCDay() === 1));
const band = (value: unknown): value is [number, number] =>
  Array.isArray(value) && value.length === 2 && value.every(positive) && value[0] < value[1];

function invalid(): never {
  throw new Error('Invalid personal chart config. See docs/personal-pack.md for fields and units.');
}

export function parsePersonal(input: unknown): PersonalConfig {
  if (typeof input !== 'object' || input === null || Array.isArray(input)) invalid();
  const settings = input as Partial<PersonalConfig>;
  if (Object.keys(settings).some(key => !Object.hasOwn(defaultPersonal, key))) invalid();
  const config = { ...defaultPersonal, ...settings };
  if (!targets(config.weeklyPlan, true) || !targets(config.longRunTargets, false) ||
      !Array.isArray(config.resultDates) || !config.resultDates.every(date) ||
      !Array.isArray(config.weightGoalsKg) || !config.weightGoalsKg.every(positive) ||
      !Array.isArray(config.targets) || !config.targets.every(goal => goal && projectionMetrics.includes(goal.metric) &&
        positive(goal.target) && date(goal.by) && ['at-most', 'at-least'].includes(goal.direction)) ||
      !band(config.easyHrBpm) || !band(config.sleepHours) || !band(config.loadBand) ||
      (config.maxHrBpm !== null && (!positive(config.maxHrBpm) || config.maxHrBpm <= config.easyHrBpm[1])) ||
      ![config.longRunMinKm, config.weeklyRampLimit, config.driftLimit, config.steadyPaceTolerance,
        config.restingHrRiseBpm, config.oxygenDropPoints, config.breathingRise].every(positive)) invalid();
  return config;
}

export async function loadPersonal(path: string | undefined) {
  let content: string;
  try {
    content = await readFile(path ?? 'config/personal.local.json', 'utf8');
  } catch (error) {
    if (!path && (error as NodeJS.ErrnoException).code === 'ENOENT') return defaultPersonal;
    throw new Error('Could not read personal chart config.');
  }
  try {
    return parsePersonal(JSON.parse(content));
  } catch {
    return invalid();
  }
}
