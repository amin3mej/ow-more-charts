import { bodyTypes, emptyData, shift, type Data, type Dataset, type Kind, type Query, type Workout, type WorkoutLap } from '../src/data.ts';

export interface Connection {
  base: string;
  key?: string;
  bearer?: string;
  release011?: boolean;
  userId: string;
}

type Fetch = typeof fetch;
type ApiKind = Exclude<Kind, 'gym'>;
type UpstreamData = Omit<Data, 'workouts' | 'gym'> & { workouts: (Workout & { id?: string; segments?: unknown[] })[] };
interface Page<T> {
  data: T[];
  pagination: { next_cursor: string | null; has_more: boolean };
}

export function requestDetails(kind: ApiKind, query: Query, release011 = false) {
  const { from, to } = query;
  const dated = new URLSearchParams({ start_date: from, end_date: to, limit: '500' });
  switch (kind) {
    case 'activity':
    case 'sleep':
    case 'recovery':
      return { path: 'summaries/' + kind, parameters: dated };
    case 'workouts':
      // Fetch a UTC day on either side for local dates across the date line.
      dated.set('start_date', shift(from, -1));
      dated.set('end_date', shift(to, 1));
      if (!release011) dated.set('source_selection', 'per_session');
      dated.append('include', 'zones');
      dated.append('include', 'segments');
      return { path: 'events/workouts', parameters: dated };
    case 'body': {
      const parameters = new URLSearchParams({
        start_time: from, end_time: to, resolution: '1day', limit: '500',
      });
      if (release011) parameters.set('filter_by_priority', 'true');
      else parameters.set('source_selection', 'per_period');
      for (const type of bodyTypes) parameters.append('types', type);
      return { path: 'timeseries', parameters };
    }
  }
}

async function fetchRows<K extends ApiKind>(
  kind: K, query: Query, connection: Connection, request: Fetch, signal: AbortSignal,
): Promise<UpstreamData[K]> {
  const { path, parameters } = requestDetails(kind, query, connection.release011);
  const url = new URL(`${connection.base.replace(/\/+$/, '')}/api/v1/users/${encodeURIComponent(connection.userId)}/${path}`);
  const rows: UpstreamData[K][number][] = [];
  const cursors = new Set<string>();
  for (let pageNumber = 0; pageNumber < 100; pageNumber++) {
    url.search = parameters.toString();
    const response = await request(url, {
      headers: connection.bearer ? { Authorization: 'Bearer ' + connection.bearer, Accept: 'application/json' }
        : { 'X-Open-Wearables-API-Key': connection.key ?? '', Accept: 'application/json' },
      redirect: 'error',
      signal,
    });
    if (!response.ok) throw new Error(`Open Wearables returned HTTP ${response.status}.`);
    const page = await response.json() as Page<UpstreamData[K][number]>;
    if (!Array.isArray(page.data) || typeof page.pagination?.has_more !== 'boolean') {
      throw new Error('Unexpected Open Wearables pagination response.');
    }
    rows.push(...page.data);
    if (!page.pagination.has_more) return rows as UpstreamData[K];
    const cursor = page.pagination.next_cursor;
    if (typeof cursor !== 'string' || !cursor || cursors.has(cursor)) {
      throw new Error('Open Wearables returned a missing or repeated cursor.');
    }
    cursors.add(cursor);
    parameters.set('cursor', cursor);
  }
  throw new Error('Open Wearables exceeded the page limit. Try a shorter date range.');
}

// Keep source metadata, record IDs, and any future API fields off the wire.
const project: { [K in ApiKind]: (rows: UpstreamData[K]) => Data[K] } = {
  activity: rows => rows.map(({ date, steps, active_minutes, active_calories_kcal, intensity_minutes }) =>
    ({ date, steps, active_minutes, active_calories_kcal,
      ...(intensity_minutes ? { intensity_minutes: { moderate: intensity_minutes.moderate, vigorous: intensity_minutes.vigorous } } : {}) })),
  recovery: rows => rows.map(({ date, resting_heart_rate_bpm, avg_hrv_rmssd_ms, avg_spo2_percent }) =>
    ({ date, resting_heart_rate_bpm, avg_hrv_rmssd_ms, avg_spo2_percent })),
  sleep: rows => rows.map(({ date, start_time, end_time, zone_offset, duration_minutes,
    efficiency_percent, avg_respiratory_rate, avg_spo2_percent, stages }) => ({
    date, start_time, end_time, zone_offset, duration_minutes, efficiency_percent, avg_respiratory_rate,
    ...(avg_spo2_percent !== undefined ? { avg_spo2_percent } : {}),
    stages: stages ? { light_minutes: stages.light_minutes, deep_minutes: stages.deep_minutes,
      rem_minutes: stages.rem_minutes, awake_minutes: stages.awake_minutes } : null,
  })),
  workouts: rows => [...new Map(rows.map((row, index) => [row.id || index, row])).values()]
    .filter(row => Number.isFinite(Date.parse(row.start_time)))
    .map(({ start_time, type, end_time, avg_heart_rate_bpm, avg_pace_sec_per_km, duration_seconds, distance_meters, hr_zones, segments }) => ({
      start_time, duration_seconds, distance_meters,
      ...(type ? { type } : {}), ...(end_time ? { end_time } : {}),
      ...(avg_heart_rate_bpm !== undefined ? { avg_heart_rate_bpm } : {}),
      ...(avg_pace_sec_per_km !== undefined ? { avg_pace_sec_per_km } : {}),
      ...(segments ? { laps: segments.flatMap(item => {
        const part = item as WorkoutLap & { kind?: string };
        if (!part || part.kind !== 'lap' || !Number.isFinite(Date.parse(part.start_time)) ||
          ![part.elapsed_seconds, part.distance_meters, part.avg_heart_rate].every(value => Number.isFinite(value) && value > 0)) return [];
        const { start_time, elapsed_seconds, distance_meters, avg_heart_rate } = part;
        return [{ start_time, elapsed_seconds, distance_meters, avg_heart_rate }];
      }) } : {}),
      hr_zones: hr_zones ? { zones: hr_zones.zones.map(({ zone, seconds }) => ({ zone, seconds })) } : null,
    })),
  body: rows => rows.filter(row => bodyTypes.includes(row.type) && Number.isFinite(Date.parse(row.timestamp)))
    .map(({ timestamp, zone_offset, type, value }) =>
      ({ timestamp, ...(zone_offset ? { zone_offset } : {}), type, value })),
};

export async function getDataset(
  requested: ApiKind[], query: Query, connection: Connection, request: Fetch = fetch,
): Promise<Dataset> {
  const data = emptyData();
  const errors: Dataset['errors'] = {};
  const signal = AbortSignal.timeout(30_000);
  async function load<K extends ApiKind>(kind: K) {
    try {
      const rows = await fetchRows(kind, query, connection, request, signal);
      data[kind] = project[kind](rows);
    } catch (error) {
      const message = error instanceof Error ? error.message : '';
      errors[kind] = /^(Open Wearables (returned|exceeded)|Unexpected Open Wearables)/.test(message)
        ? message : 'Could not read Open Wearables. Check connectivity and the configured API.';
    }
  }
  await Promise.all(requested.map(load));
  if (connection.release011) {
    // 0.11 returns every source. Keep the richer of exact same-type interval duplicates.
    const sessions = new Map<string, Workout>();
    for (const session of data.workouts) {
      const end = Date.parse(session.end_time ?? '');
      const key = session.type && end > Date.parse(session.start_time)
        ? [session.type, Date.parse(session.start_time), end].join(':') : String(sessions.size);
      const current = sessions.get(key);
      const coverage = (row: Workout) => Number(row.distance_meters != null) + Number(row.avg_heart_rate_bpm != null)
        + Number(Boolean(row.laps?.length)) + Number(Boolean(row.hr_zones?.zones.length));
      if (!current || coverage(session) > coverage(current)) sessions.set(key, session);
    }
    data.workouts = [...sessions.values()];
  }
  return { data, errors };
}
