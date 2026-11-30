import { spawnSync } from 'node:child_process';
import { access, cp, mkdir, readFile, readdir, writeFile } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import { extendLineChart } from './portal-line.mjs';
import { fileURLToPath } from 'node:url';

const overlay = fileURLToPath(new URL('../', import.meta.url));
const pinned = '183e8cc4f6de897dbd288c93d49a691f2cf721ae';
const [location, ...flags] = process.argv.slice(2);
if (!location || flags.some(flag => !['--archive', '--skip-install'].includes(flag))) {
  throw new Error('Usage: node scripts/apply-portal.mjs OPEN_WEARABLES_ROOT [--archive] [--skip-install]');
}
const root = resolve(location);
const frontend = join(root, 'frontend');
const tabsFile = join(frontend, 'src/lib/users/tabs.ts');
const packageFile = join(frontend, 'package.json');
const tabs = await readFile(tabsFile, 'utf8');
const pkg = JSON.parse(await readFile(packageFile, 'utf8'));
if (pkg.version !== '0.11.0') throw new Error('Expected Open Wearables frontend 0.11.0.');
if (!flags.includes('--archive')) {
  const revision = spawnSync('git', ['rev-parse', 'HEAD'], { cwd: root, encoding: 'utf8' });
  if (revision.status !== 0 || revision.stdout.trim() !== pinned) {
    throw new Error(`Expected Open Wearables commit ${pinned}. Use --archive for the pinned source archive.`);
  }
}

const tab = "\t{ slug: 'more-charts', label: 'More Charts', icon: ChartColumn },";
const body = /^[\t ]*\{ slug: 'body', label: 'Body', icon: Scale \},$/m;
if (!body.test(tabs) || !tabs.includes("import ChartColumn from '@lucide/svelte/icons/chart-column';")) {
  throw new Error('The pinned Body tab anchor or chart icon was not found.');
}
if (tabs.includes("slug: 'more-charts'") && !tabs.includes(tab)) throw new Error('More Charts tab slug is already in use.');

const lib = join(frontend, 'src/lib/ow-more-charts');
const route = join(frontend, 'src/routes/(app)/users/[id]/more-charts');
const marker = join(lib, '.ow-more-charts-overlay');
const present = async path => access(path).then(() => true, () => false);
if ((await present(lib) || await present(route)) && !await present(marker)) throw new Error('The overlay target path is already in use.');
await mkdir(lib, { recursive: true });
await writeFile(marker, pinned + '\n');
for (const name of ['chart', 'data', 'exports', 'layout', 'monthly-steps', 'native-geometry', 'overnight', 'personal-config', 'projections', 'training']) {
  await cp(join(overlay, 'src', name + '.ts'), join(lib, name + '.ts'));
}
const files = (await readdir(join(overlay, 'src/charts'))).filter(file => file.endsWith('.ts')).sort();
await cp(join(overlay, 'src/charts'), join(lib, 'charts'), { recursive: true });
const imports = files.map((file, index) => `import chart${index} from './charts/${file}';`);
const registry = [
  "import type { Chart } from './chart.ts';",
  ...imports,
  `export const charts: Chart[] = [${files.map((_, i) => 'chart' + i).join(', ')}];`,
  "charts.sort((a, b) => a.order - b.order || a.title.localeCompare(b.title));",
  "if (new Set(charts.map(chart => chart.id)).size !== charts.length) throw new Error('Duplicate chart id.');",
];
await writeFile(join(lib, 'registry.ts'), registry.join('\n') + '\n');
await cp(join(overlay, 'overlay/components'), join(lib, 'components'), { recursive: true });
for (const name of ['open-wearables', 'personal-config', 'hevy']) {
  const source = await readFile(join(overlay, 'server', name + '.ts'), 'utf8');
  const target = join(lib, 'server', name + '.ts');
  await mkdir(dirname(target), { recursive: true });
  await writeFile(target, source.replaceAll('../src/', '../'));
}
await cp(join(overlay, 'overlay/route'), route, { recursive: true });

await extendLineChart(join(frontend, 'src/lib/components/charts/LineChart.svelte'));
// Apply after other overlays anchored on Body so More Charts stays adjacent.
const tabOrder = tabs.replace(tab + '\n', '').replace(body, '$&\n' + tab);
if (tabOrder !== tabs) await writeFile(tabsFile, tabOrder);
if (!flags.includes('--skip-install')) {
  const install = spawnSync(process.env.BUN_BIN || 'bun', ['install', '--frozen-lockfile'], { cwd: frontend, stdio: 'inherit' });
  if (install.error || install.status !== 0) throw new Error('Bun install failed. Rerun the overlay after dependencies are available.');
}
await cp(join(overlay, 'LICENSE'), join(frontend, 'static/ow-more-charts-licenses.txt'));
console.log('More Charts overlay applied to the Open Wearables 0.11.0 frontend.');
