import { env } from '$env/dynamic/private';
import { resolve } from '$app/paths';
import { requireToken } from '$lib/server/guard';
import { userActions } from '$lib/server/user-actions';
import { defaultRange, parsePeriod } from '$lib/filters/period';
import { completedThrough, length, localDay, shift, validRange } from '$lib/ow-more-charts/data';
import { defaultPersonal } from '$lib/ow-more-charts/personal-config';
import { loadPersonal } from '$lib/ow-more-charts/server/personal-config';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ locals, params, parent, setHeaders, url }) => {
  await requireToken(locals);
  await parent();
  setHeaders({ 'cache-control': 'no-store' });
  const zone = env.CHARTS_TIME_ZONE || 'UTC';
  const now = Date.now();
  const today = localDay(now, zone);
  const completeThrough = completedThrough(now, zone, env.CHARTS_DAY_CUTOVER);
  const fallback = defaultRange(new Date(today));
  const period = parsePeriod(url.searchParams, fallback);
  // The standard period control supports All time. Bound chart density to one year.
  const from = period.from ?? shift(today, -365);
  const to = period.to ?? today;
  const requested = { from, to };
  const valid = validRange(requested, 80000);
  const limited = valid && length(requested) > 366;
  const range = valid ? { from: limited ? shift(to, -365) : from, to } : { from: fallback.from!, to: fallback.to! };
  return {
    period: valid ? period : fallback, range, limited, today, completeThrough,
    endpoint: resolve('/(app)/users/[id]/more-charts/data', { id: params.id }),
    zone,
    personal: env.CHARTS_PERSONAL_USER_ID === params.id ? await loadPersonal(env.CHARTS_PERSONAL_CONFIG) : defaultPersonal,
  };
};

export const actions = userActions as Actions;
