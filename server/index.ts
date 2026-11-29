import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, resolve, sep } from 'node:path';
import { kinds, validRange, type Kind } from '../src/data.ts';
import { getDataset } from './open-wearables.ts';

const mode = process.env.CHARTS_MODE ?? 'demo';
const host = process.env.HOST ?? '127.0.0.1';
const port = Number(process.env.PORT ?? '4173');
const base = process.env.OW_BASE_URL ?? '';
const key = process.env.OW_API_KEY ?? '';
const userId = process.env.OW_USER_ID ?? '';
const zone = process.env.CHARTS_TIME_ZONE ?? 'UTC';
if (mode !== 'demo' && mode !== 'live') throw new Error('CHARTS_MODE must be demo or live.');
if (mode === 'live') {
  let url: URL;
  try {
    url = new URL(base);
  } catch {
    throw new Error('Set OW_BASE_URL to the Open Wearables backend URL.');
  }
  if (!['http:', 'https:'].includes(url.protocol) || url.username || url.password || url.search || url.hash ||
    !key || !/^[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}$/i.test(userId)) {
    throw new Error('Check OW_BASE_URL, OW_API_KEY and OW_USER_ID.');
  }
}
try {
  new Intl.DateTimeFormat('en', { timeZone: zone });
} catch {
  throw new Error('CHARTS_TIME_ZONE must be a valid IANA time zone.');
}

const dist = resolve('dist');
const mime: Record<string, string> = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8', '.svg': 'image/svg+xml', '.txt': 'text/plain; charset=utf-8',
};
createServer(async (request, response) => {
  response.setHeader('X-Content-Type-Options', 'nosniff');
  response.setHeader('Referrer-Policy', 'no-referrer');
  response.setHeader('Content-Security-Policy', "default-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; base-uri 'none'; frame-ancestors 'none'");
  response.setHeader('Cache-Control', 'no-store');
  const json = (status: number, value: unknown) => {
    response.writeHead(status, { 'Content-Type': 'application/json' });
    response.end(JSON.stringify(value));
  };
  if (request.method !== 'GET') return json(405, { error: 'GET required.' });
  const url = new URL(request.url ?? '/', 'http://localhost');
  if (url.pathname === '/api/config') return json(200, { mode, zone });
  if (url.pathname === '/api/data') {
    if (mode !== 'live') return json(404, { error: 'Live data is disabled.' });
    const query = { from: url.searchParams.get('from') ?? '', to: url.searchParams.get('to') ?? '', zone };
    const requested = [...new Set(url.searchParams.getAll('kind'))];
    if (!validRange(query, 761) || !requested.length || requested.some(kind => !kinds.includes(kind as Kind))) {
      return json(400, { error: 'Invalid date range or data type.' });
    }
    return json(200, await getDataset(requested as Kind[], query, { base, key, userId }));
  }
  const filename = resolve(dist, '.' + (url.pathname === '/' ? '/index.html' : url.pathname));
  if (!filename.startsWith(dist + sep) || !mime[extname(filename)]) return json(404, { error: 'Not found.' });
  try {
    const body = await readFile(filename);
    response.writeHead(200, { 'Content-Type': mime[extname(filename)] });
    response.end(body);
  } catch {
    json(404, { error: 'File not found. Run npm run build before starting the app.' });
  }
}).listen(port, host, () => console.log(`OW More Charts (${mode}) at http://${host}:${port}`));
