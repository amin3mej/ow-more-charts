import { readFile, writeFile } from 'node:fs/promises';

const notices = [
  ['OW More Charts', ['LICENSE']],
  ['Apache ECharts', ['node_modules/echarts/LICENSE', 'node_modules/echarts/NOTICE']],
  ['zrender', ['node_modules/zrender/LICENSE']],
  ['tslib', ['node_modules/tslib/LICENSE.txt', 'node_modules/tslib/CopyrightNotice.txt']],
];
const sections = await Promise.all(notices.map(async ([name, paths]) =>
  name + '\n\n' + (await Promise.all(paths.map(path => readFile(path, 'utf8')))).join('\n\n')));
await writeFile('dist/licenses.txt', sections.join('\n\n' + '-'.repeat(72) + '\n\n') + '\n');
