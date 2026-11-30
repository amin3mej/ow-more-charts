import { validRange } from './data.ts';

export interface Target {
  date: string;
  km: number;
}

export const projectionMetrics = ['weight', 'body_fat_percentage', 'lean_body_mass', 'bmi', 'vo2_max', 'steps', 'resting_hr', 'weekly_running_km', 'long_run_km'] as const;
export type ProjectionMetric = typeof projectionMetrics[number];
export interface Goal {
  metric: ProjectionMetric;
  target: number;
  by?: string;
  direction: 'at-most' | 'at-least';
}

export function isGoal(value: unknown): value is Goal {
  if (!value || typeof value !== 'object') return false;
  const goal = value as Partial<Goal>;
  return projectionMetrics.some(metric => metric === goal.metric) &&
    typeof goal.target === 'number' && Number.isFinite(goal.target) && goal.target > 0 &&
    (goal.direction === 'at-most' || goal.direction === 'at-least') &&
    (goal.by === undefined || (typeof goal.by === 'string' && validRange({ from: goal.by, to: goal.by })));
}

export interface PersonalConfig {
  weeklyPlan: Target[];
  longRunTargets: Target[];
  resultDates: string[];
  weightGoalsKg: number[];
  targets: Goal[];
  easyHrBpm: [number, number];
  maxHrBpm: number | null;
  longRunMinKm: number;
  sleepNeedHours: number | null;
  sleepHours: [number, number];
  weeklyRampLimit: number;
  driftLimit: number;
  steadyPaceTolerance: number;
  restingHrRiseBpm: number;
  loadBand: [number, number];
  oxygenDropPoints: number;
  breathingRise: number;
}

export const defaultPersonal: PersonalConfig = {
  weeklyPlan: [],
  longRunTargets: [],
  resultDates: [],
  weightGoalsKg: [],
  targets: [],
  easyHrBpm: [125, 140],
  maxHrBpm: null,
  longRunMinKm: 12,
  sleepNeedHours: null,
  sleepHours: [8, 9],
  weeklyRampLimit: 0.1,
  driftLimit: 0.05,
  steadyPaceTolerance: 0.05,
  restingHrRiseBpm: 5,
  loadBand: [0.8, 1.3],
  oxygenDropPoints: 2,
  breathingRise: 2,
};

export function includeWeightGoals(goals: Goal[], weights: number[]): Goal[] {
  const missing = [...new Set(weights)].filter(weight =>
    !goals.some(goal => goal.metric === 'weight' && goal.direction === 'at-most' && goal.target === weight));
  return [...goals, ...missing.map(target => ({ metric: 'weight', target, direction: 'at-most' } as const))];
}
