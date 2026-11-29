export interface Target {
  date: string;
  km: number;
}

export const projectionMetrics = ['weight', 'body_fat_percentage', 'lean_body_mass', 'bmi', 'vo2_max', 'steps', 'resting_hr', 'weekly_running_km'] as const;
export type ProjectionMetric = typeof projectionMetrics[number];
export interface Goal {
  metric: ProjectionMetric;
  target: number;
  by: string;
  direction: 'at-most' | 'at-least';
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
  sleepHours: [8, 9],
  weeklyRampLimit: 0.1,
  driftLimit: 0.05,
  steadyPaceTolerance: 0.05,
  restingHrRiseBpm: 5,
  loadBand: [0.8, 1.3],
  oxygenDropPoints: 2,
  breathingRise: 2,
};
