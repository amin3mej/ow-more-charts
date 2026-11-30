import { env } from '$env/dynamic/private';
import { env as publicEnv } from '$env/dynamic/public';
import { resolve } from '$app/paths';
import { json, redirect } from '@sveltejs/kit';
import { requireToken } from '$lib/server/guard';
import { kinds, validRange, type Kind } from '$lib/ow-more-charts/data';
import { attachGym } from '$lib/ow-more-charts/server/hevy';
import { getDataset } from '$lib/ow-more-charts/server/open-wearables';
import type { RequestHandler } from './$types';

export const GET: RequestHandler = async ({ params, locals, url, setHeaders }) => {
  const bearer = await requireToken(locals);
  if (locals.auth.session()?.passwordChange) redirect(303, resolve('/change-password'));
  setHeaders({ 'cache-control': 'no-store' });
  const query = {
    from: url.searchParams.get('from') ?? '', to: url.searchParams.get('to') ?? '',
    zone: env.CHARTS_TIME_ZONE || 'UTC',
  };
  const requestKinds = [...new Set(url.searchParams.getAll('kind'))];
  if (!validRange(query, 1100) || !requestKinds.length || requestKinds.some(kind => !kinds.includes(kind as Kind))) {
    return json({ error: 'Invalid date range or data type.' }, { status: 400 });
  }
  const selected = requestKinds as Kind[];
  const dataset = await getDataset(selected.filter(kind => kind !== 'gym'), query, {
    base: env.API_URL || publicEnv.VITE_API_URL || 'http://localhost:8000',
    userId: params.id, bearer, release011: true,
  });
  if (selected.includes('gym') && env.CHARTS_PERSONAL_USER_ID === params.id) {
    await attachGym(dataset, query, {
      file: env.CHARTS_HEVY_FILE, apiEnabled: env.CHARTS_HEVY_API_ENABLED === 'true', apiKey: env.CHARTS_HEVY_API_KEY,
    });
  }
  return json(dataset);
};
