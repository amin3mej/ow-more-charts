import * as echarts from 'echarts/core';
import { BarChart, HeatmapChart, LineChart, ScatterChart } from 'echarts/charts';
import { GridComponent, TooltipComponent, VisualMapComponent } from 'echarts/components';
import { CanvasRenderer } from 'echarts/renderers';
import { charts } from './registry.ts';
import { demoDataset, demoEnd } from './demo.ts';
import { dailyStats, mean, number, type Chart, type Colors, type Plot } from './chart.ts';
import { localDay, previous, shift, validRange, type Dataset, type Kind, type Query, type Range } from './data.ts';
import { loadLayout, saveLayout } from './layout.ts';
import { exportCsv, exportPng } from './exports.ts';
import { palette } from './render.ts';
import './style.css';

echarts.use([BarChart, HeatmapChart, LineChart, ScatterChart, GridComponent, TooltipComponent, VisualMapComponent, CanvasRenderer]);

const icons = {
  pulse: '<path d="M2 12h5l3-7 4 14 3-7h5"/>',
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M19 5l-1.5 1.5m-11 11L5 19"/>',
  moon: '<path d="M20.8 13.4A9 9 0 0 1 10.6 3.2 9 9 0 1 0 20.8 13.4Z"/>',
  calendar: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M16 3v4M8 3v4M3 10h18"/>',
  sliders: '<path d="M4 7h16M4 17h16"/><circle cx="9" cy="7" r="2.5"/><circle cx="15" cy="17" r="2.5"/>',
  steps: '<path d="M3 18v-4h6v-4h6V6h6"/>',
  heart: '<path d="M20.8 8.6c0 4-8.8 9-8.8 9s-8.8-5-8.8-9a4.4 4.4 0 0 1 8.8 0 4.4 4.4 0 0 1 8.8 0Z"/>',
  workout: '<path d="M4 9v6m3-9v12m10-12v12m3-9v6M7 12h10"/>',
  scale: '<rect x="4" y="4" width="16" height="16" rx="3"/><path d="M8 10a4 4 0 0 1 8 0m-4 0 1.5-2"/>',
  ruler: '<path d="m4 15 11-11 5 5-11 11zM13 6l2 2m-5 1 2 2m-5 1 2 2"/>',
  percent: '<path d="m6 18 12-12"/><circle cx="7.5" cy="7.5" r="2.5"/><circle cx="16.5" cy="16.5" r="2.5"/>',
  close: '<path d="m6 6 12 12M18 6 6 18"/>',
};
const icon = (name: keyof typeof icons) =>
  '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + icons[name] + '</svg>';

function element<K extends keyof HTMLElementTagNameMap>(tag: K, className = '', value?: string) {
  const node = document.createElement(tag);
  node.className = className;
  if (value !== undefined) node.textContent = value;
  return node;
}
function byId<T extends HTMLElement = HTMLElement>(id: string) {
  return document.getElementById(id) as T;
}

const app = byId('app');
app.innerHTML = `
<header class="top"><div class="top-inner">
  <a class="brand" href="./"><span class="brand-icon">${icon('pulse')}</span> OW More Charts</a>
  <div class="top-actions"><span id="mode" class="mode"></span><button id="theme" class="icon-button" type="button"></button></div>
</div></header>
<main class="shell">
  <section class="page-heading">
    <div><h1>How am I doing?</h1><p id="profile"></p></div>
    <button class="action" id="customize" type="button">${icon('sliders')} Customize</button>
  </section>
  <nav class="groups" id="groups" aria-label="Charts views"></nav>
  <section class="controls" aria-label="Trend period">
    <div class="period-label">
      <span>Trend period</span>
      <div class="date-context">${icon('calendar')}<span id="date-label"></span></div>
    </div>
    <div id="ranges" class="segmented" role="group" aria-label="Date range">
        <button data-range="7" type="button">7D</button><button data-range="30" type="button">30D</button>
        <button data-range="90" type="button">90D</button><button data-range="365" type="button">1Y</button>
        <button data-range="custom" type="button">Custom</button>
      </div>
    <label class="compare"><input type="checkbox" id="compare"> Compare previous period</label>
  </section>
  <form id="custom-dates" class="date-form" hidden>
    <label>Start <input id="from" type="date" required></label>
    <label>End <input id="to" type="date" required></label>
    <button class="action" type="submit">Apply range</button>
    <span id="range-error" role="alert"></span>
  </form>
  <section class="overview" id="overview" aria-label="Period at a glance"></section>
  <section aria-labelledby="charts-title">
    <div class="section-heading"><h2 id="charts-title"></h2><p id="chart-count"></p></div>
    <p id="status" class="status" role="status"></p>
    <div id="cards" class="cards"></div>
  </section>
  <footer><a href="./licenses.txt">Licenses</a><span id="timezone"></span></footer>
</main>
<dialog id="layout-dialog" aria-labelledby="layout-title">
  <div class="dialog-top"><h2 id="layout-title">Customize charts</h2>
  <form method="dialog"><button class="icon-button" aria-label="Close customization">${icon('close')}</button></form></div>
  <p>Choose which charts to show and move them into order.</p>
  <div id="layout-list"></div>
  <form method="dialog" class="dialog-bottom"><button class="action">Done</button></form>
</dialog>`;

const groups = ['Body', 'All charts', 'Activity', 'Sleep', 'Recovery', 'Workouts', 'Patterns'];
const groupId = (label: string) => label.toLowerCase().replaceAll(' ', '-');
const groupFromUrl = () => groups.find(name => groupId(name) === new URLSearchParams(location.search).get('view')) ?? groups[0];
const chartById = new Map(charts.map(chart => [chart.id, chart]));
const layout = loadLayout(charts.map(chart => chart.id));
const dialog = byId<HTMLDialogElement>('layout-dialog');
const compare = byId<HTMLInputElement>('compare');
const dateForm = byId<HTMLFormElement>('custom-dates');
const status = byId('status');
const cards = byId('cards');
let group = groupFromUrl();
let mode: 'demo' | 'live' = 'demo';
let zone = 'UTC';
let selection = '30';
let range: Range = { from: shift(demoEnd, -29), to: demoEnd };
let dataset: Dataset | undefined;
let controller: AbortController | undefined;
let failure = '';
let themeColors: Colors;
let plots: echarts.EChartsType[] = [];
const resizeObserver = new ResizeObserver(() => plots.forEach(chart => chart.resize()));
resizeObserver.observe(cards);

function applyTheme() {
  const dark = layout.theme === 'dark';
  document.documentElement.dataset.theme = layout.theme;
  const theme = byId<HTMLButtonElement>('theme');
  theme.innerHTML = icon(dark ? 'sun' : 'moon');
  theme.title = dark ? 'Switch to light theme' : 'Switch to dark theme';
  theme.setAttribute('aria-label', theme.title);
  const themeStyle = getComputedStyle(document.documentElement);
  const color = (token: string) => themeStyle.getPropertyValue(token).trim();
  themeColors = { background: color('--surface'), ink: color('--ink'), muted: color('--muted'), grid: color('--border') };
}
applyTheme();

function selectedCharts() {
  return layout.order.filter(id => !layout.hidden.includes(id)).map(id => chartById.get(id)!)
    .filter(chart => group === 'All charts' || chart.group === group || chart.alsoIn?.some(section => section === group));
}

function describeRange(period: Range) {
  const date = (day: string, year: boolean) => new Intl.DateTimeFormat('en', {
    month: 'short', day: 'numeric', year: year ? 'numeric' : undefined, timeZone: 'UTC',
  }).format(Date.parse(day));
  return date(period.from, period.from.slice(0, 4) !== period.to.slice(0, 4)) + ' – ' + date(period.to, true);
}

function header() {
  byId('mode').textContent = mode === 'demo' ? 'Synthetic demo' : 'Open Wearables';
  byId('profile').textContent = 'Charts · ' + (mode === 'demo' ? 'Demo profile' : 'Configured Open Wearables profile');
  byId('charts-title').textContent = group === 'Body' ? 'Body trends' : group === 'All charts' ? 'All trends' : group + ' trends';
  byId('date-label').textContent = describeRange(range);
  byId('timezone').textContent = 'Workout time zone · ' + zone;
  byId('chart-count').textContent = `${selectedCharts().length} of ${charts.length} charts`;
  byId('ranges').querySelectorAll<HTMLButtonElement>('button').forEach(button =>
    button.setAttribute('aria-pressed', String(button.dataset.range === selection)));
  byId('groups').querySelectorAll('a').forEach(link => {
    if (link.textContent === group) link.setAttribute('aria-current', 'page');
    else link.removeAttribute('aria-current');
  });
}

interface MetricTile {
  label: string;
  value: string;
  unit: string;
  icon: keyof typeof icons;
  detail: string;
}

const formatMeasure = new Intl.NumberFormat(undefined, { maximumFractionDigits: 1 });

function bodyMetrics(): MetricTile[] {
  const composition = [
    { id: 'weight', label: 'Weight', icon: 'scale' },
    { id: 'height', label: 'Height', icon: 'ruler' },
    { id: 'body-fat', label: 'Body fat', icon: 'percent' },
    { id: 'bmi', label: 'BMI', icon: 'pulse' },
  ] as const;
  return composition.map(metric => {
    const plot = dataset && chartById.get(metric.id)?.transform(dataset.data, { ...range, zone });
    const latest = plot && dailyStats(plot)?.latest;
    return { ...metric, unit: plot?.unit ?? '', value: latest ? formatMeasure.format(latest.value) : '—',
      detail: latest ? 'Latest · ' + latest.day : dataset?.errors.body ? 'Could not load readings' :
        dataset ? 'No reading in this period' : 'Loading…' };
  });
}

function generalMetrics(): MetricTile[] {
  const dayInRange = (date: string) => date >= range.from && date <= range.to;
  const activity = dataset?.data.activity.filter(row => dayInRange(row.date)) ?? [];
  const sleep = dataset?.data.sleep.filter(row => dayInRange(row.date)) ?? [];
  const recovery = dataset?.data.recovery.filter(row => dayInRange(row.date)) ?? [];
  const workouts = dataset?.data.workouts.filter(row => dayInRange(localDay(row.start_time, zone))) ?? [];
  const minutes = mean(sleep.map(row => number(row.duration_minutes)));
  const steps = mean(activity.map(row => number(row.steps)));
  const resting = mean(recovery.map(row => number(row.resting_heart_rate_bpm)));
  const format = (value: number | null) => value === null ? '—' : Math.round(value).toLocaleString();
  return [
    { label: 'Daily steps', value: format(steps), unit: 'steps', icon: 'steps', detail: 'Average / recorded day' },
    { label: 'Nightly sleep', value: minutes === null ? '—' : (minutes / 60).toFixed(1), unit: 'h', icon: 'moon', detail: 'Average main sleep' },
    { label: 'Resting heart rate', value: format(resting), unit: 'bpm', icon: 'heart', detail: 'Average / recorded day' },
    { label: 'Workouts', value: dataset && !dataset.errors.workouts ? String(workouts.length) : '—', unit: 'sessions', icon: 'workout', detail: 'Recorded in this period' },
  ];
}

function overview() {
  const metrics = group === 'Body' ? bodyMetrics() : generalMetrics();
  byId('overview').replaceChildren(...metrics.map(metric => {
    const card = element('article', 'metric');
    const title = element('div', 'metric-title');
    const mark = element('span', 'metric-icon ' + metric.icon);
    mark.innerHTML = icon(metric.icon);
    title.append(mark, document.createTextNode(metric.label));
    const value = element('div', 'metric-value', metric.value);
    if (metric.value !== '—') value.append(element('span', '', metric.unit));
    card.append(title, value, element('p', '', metric.detail));
    return card;
  }));
}

function legend(plot: Plot, compared: boolean, current: boolean) {
  const result = element('div', 'legend');
  const labels = plot.legendNote ? [] : plot.band
    ? plot.names.filter((_, i) => !plot.band?.includes(i)).concat('Baseline band')
    : plot.comparison === 'scatter' ? [current ? 'Selected period' : 'Previous period'] : plot.names;
  labels.forEach((label, i) => {
    const item = element('span');
    const dot = element('i', plot.band && label === 'Baseline band' ? 'band' : '');
    dot.style.background = palette[(plot.band && label === 'Baseline band' ? 0 : i) % palette.length];
    item.append(dot, document.createTextNode(label));
    result.append(item);
  });
  if (plot.legendNote) result.append(element('span', '', plot.legendNote));
  if (compared) {
    const item = element('span');
    const scatter = plot.comparison === 'scatter';
    const dot = element('i', scatter ? '' : 'previous');
    if (scatter) dot.style.background = palette[1];
    item.append(dot, document.createTextNode(scatter ? ' Previous period' : ' Previous period (dashed)'));
    result.append(item);
  }
  return result;
}

function chartCard(chart: Chart, available: Dataset) {
  const card = element('article', 'chart-card' + (chart.wide ? ' wide' : ''));
  card.dataset.chart = chart.id;
  const prior = compare.checked ? previous(range) : undefined;
  const current = chart.transform(available.data, { ...range, zone });
  const before = prior ? chart.transform(available.data, { ...prior, zone }) : undefined;
  const top = element('div', 'chart-top');
  const heading = element('div');
  heading.append(element('h3', '', chart.title), element('p', '', chart.description));
  const actions = element('div', 'exports');
  const button = (label: string, handler: () => void) => {
    const exportButton = element('button', 'export', label);
    exportButton.type = 'button';
    exportButton.setAttribute('aria-label', `Export ${chart.title} as ${label}`);
    exportButton.addEventListener('click', handler);
    actions.append(exportButton);
    return exportButton;
  };
  top.append(heading, actions);
  card.append(top);
  const errors = chart.fetch.flatMap(kind => available.errors[kind] ? [`${kind}: ${available.errors[kind]}`] : []);
  if (errors.length) card.append(element('p', 'notice problem', 'Could not load ' + errors.join(' ')));
  const hasValues = (plot: Plot) => plot.rows.some(row => row.values.some(value => value !== null));
  const hasCurrent = hasValues(current);
  const hasPrior = Boolean(before && hasValues(before));
  if (!hasCurrent && !hasPrior) {
    if (!errors.length) card.append(element('div', 'empty', 'Missing in this range · ' + current.missing.join(', ')));
    return card;
  }
  if (current.missing.length && !errors.length) {
    card.append(element('p', 'notice', 'Missing in selected period · ' + current.missing.join(', ')));
  }
  if (before && !hasPrior && before.missing.length && !errors.length) {
    card.append(element('p', 'notice', 'Missing in previous period · ' + before.missing.join(', ')));
  }

  if (chart.showStats) {
    const readings = dailyStats(current);
    if (readings) {
      const stats = element('dl', 'chart-stats');
      const values = [
        ['Latest', formatMeasure.format(readings.latest.value)],
        ['Low', formatMeasure.format(readings.low)],
        ['High', formatMeasure.format(readings.high)],
        ['Recorded days', String(readings.days)],
      ];
      for (const [label, value] of values) {
        const item = element('div');
        const measurement = element('dd', '', value);
        if (label === 'Latest') measurement.title = readings.latest.day;
        item.append(element('dt', '', label), measurement);
        stats.append(item);
      }
      card.append(stats);
    }
  }
  const renderable = hasCurrent ? current : before!;
  const overlay = hasCurrent && hasPrior && current.comparison !== 'separate' ? before : undefined;
  const panel = element('div', 'plot-wrapper');
  panel.append(element('div', 'unit', (hasCurrent ? '' : 'Previous period · ') + renderable.unit));
  const plotArea = element('div', 'plot');
  plotArea.setAttribute('role', 'img');
  plotArea.setAttribute('aria-label', chart.title + ' chart. Use CSV for the plotted values.');
  panel.append(plotArea);
  card.append(panel, legend(renderable, Boolean(overlay), hasCurrent));
  let previousArea: HTMLElement | undefined;
  if (current.comparison === 'separate' && before && hasPrior) {
    card.append(element('div', 'unit', 'Previous period'));
    previousArea = element('div', 'plot');
    previousArea.setAttribute('role', 'img');
    previousArea.setAttribute('aria-label', chart.title + ' for the previous period');
    card.append(previousArea);
  }
  let plot: echarts.EChartsType;
  let priorPlot: echarts.EChartsType | undefined;
  const imageButton = button('PNG', () => exportPng(plot, chart.id, chart.title,
    describeRange(hasCurrent ? range : prior!) + ' · ' + renderable.unit, themeColors,
    before && hasPrior && hasCurrent ? describeRange(prior!) : undefined, priorPlot));
  button('CSV', () => exportCsv(chart.id, current, before));
  requestAnimationFrame(() => {
    if (!plotArea.isConnected) return;
    plot = echarts.init(plotArea);
    plot.setOption(chart.render(renderable, overlay, themeColors));
    plots.push(plot);
    if (previousArea && before) {
      priorPlot = echarts.init(previousArea);
      priorPlot.setOption(chart.render(before, undefined, themeColors));
      plots.push(priorPlot);
    }
    imageButton.disabled = false;
  });
  imageButton.disabled = true;
  return card;
}

function render() {
  header();
  overview();
  plots.forEach(chart => chart.dispose());
  plots = [];
  const selected = selectedCharts();
  let message = failure;
  status.replaceChildren();
  if (!message && !dataset) message = 'Loading chart data…';
  if (!message && !selected.length) message = 'No visible charts in this category. Use Customize to show charts.';
  if (!message && compare.checked) message = 'Previous period · ' + describeRange(previous(range));
  status.append(message);
  status.classList.toggle('problem', Boolean(failure));
  if (failure) {
    const retry = element('button', 'action', 'Retry');
    retry.addEventListener('click', () => void (dataset === undefined && failure.startsWith('Dashboard configuration') ? start() : refresh()));
    status.append(retry);
  }
  cards.replaceChildren(...(dataset ? selected.map(chart => chartCard(chart, dataset!)) : []));
}

async function refresh() {
  controller?.abort();
  const active = new AbortController();
  controller = active;
  failure = '';
  const earliest = compare.checked ? previous(range).from : range.from;
  const lookback = Math.max(...charts.map(chart => chart.lookback ?? 0));
  const query: Query = { from: shift(earliest, -lookback), to: range.to, zone };
  if (mode === 'demo') {
    dataset = demoDataset(query);
    render();
    return;
  }
  dataset = undefined;
  render();
  const parameters = new URLSearchParams({ from: query.from, to: query.to });
  const kinds = new Set<Kind>(charts.flatMap(chart => [...chart.fetch]));
  kinds.forEach(kind => parameters.append('kind', kind));
  try {
    const response = await fetch('./api/data?' + parameters, { signal: active.signal });
    if (!response.ok) throw new Error('Data request failed');
    const received: Dataset = await response.json();
    if (active.signal.aborted) return;
    dataset = received;
  } catch {
    if (active.signal.aborted) return;
    failure = 'Could not load the dashboard dataset.';
  }
  render();
}

function drawLayout(focus?: string) {
  const list = byId('layout-list');
  list.replaceChildren(...layout.order.map((id, index) => {
    const chart = chartById.get(id)!;
    const row = element('div', 'layout-row');
    const label = element('label');
    const visible = element('input');
    visible.type = 'checkbox';
    visible.checked = !layout.hidden.includes(id);
    visible.addEventListener('change', () => {
      layout.hidden = visible.checked ? layout.hidden.filter(item => item !== id) : [...layout.hidden, id];
      saveLayout(layout);
      render();
    });
    label.append(visible, document.createTextNode(chart.title));
    row.append(label);
    for (const direction of [-1, 1]) {
      const move = element('button', 'icon-button move', direction < 0 ? '↑' : '↓');
      move.type = 'button';
      move.disabled = !layout.order[index + direction];
      move.setAttribute('aria-label', `Move ${chart.title} ${direction < 0 ? 'up' : 'down'}`);
      move.id = `move-${id}-${direction}`;
      move.addEventListener('click', () => {
        const next = index + direction;
        [layout.order[index], layout.order[next]] = [layout.order[next], layout.order[index]];
        saveLayout(layout);
        drawLayout(move.id);
        render();
      });
      row.append(move);
    }
    return row;
  }));
  if (focus) {
    const button = byId<HTMLButtonElement>(focus);
    if (!button.disabled) button.focus();
    else button.parentElement?.querySelector<HTMLInputElement>('input')?.focus();
  }
}

byId('theme').addEventListener('click', () => {
  layout.theme = layout.theme === 'light' ? 'dark' : 'light';
  saveLayout(layout);
  applyTheme();
  render();
});
byId('customize').addEventListener('click', () => {
  drawLayout();
  dialog.showModal();
});
for (const name of groups) {
  const link = element('a', '', name);
  link.href = '?view=' + groupId(name);
  link.addEventListener('click', event => {
    if (event.button !== 0 || event.metaKey || event.ctrlKey || event.altKey || event.shiftKey) return;
    event.preventDefault();
    if (group === name) return;
    history.pushState(null, '', link.href);
    group = name;
    render();
  });
  byId('groups').append(link);
}
window.addEventListener('popstate', () => {
  group = groupFromUrl();
  render();
});
byId('ranges').querySelectorAll<HTMLButtonElement>('button').forEach(button => {
  button.addEventListener('click', () => {
    selection = button.dataset.range!;
    dateForm.hidden = selection !== 'custom';
    if (selection === 'custom') {
      byId<HTMLInputElement>('from').value = range.from;
      byId<HTMLInputElement>('to').value = range.to;
      header();
      return;
    }
    const to = mode === 'demo' ? demoEnd : localDay(Date.now(), zone);
    range = { from: shift(to, 1 - Number(selection)), to };
    void refresh();
  });
});
dateForm.addEventListener('submit', event => {
  event.preventDefault();
  const next = { from: byId<HTMLInputElement>('from').value, to: byId<HTMLInputElement>('to').value };
  if (!validRange(next)) {
    byId('range-error').textContent = 'Choose an ordered date range of at most 366 days.';
    return;
  }
  byId('range-error').textContent = '';
  range = next;
  void refresh();
});
compare.addEventListener('change', () => void refresh());

async function start() {
  try {
    const response = await fetch('./api/config');
    if (!response.ok) throw new Error('Configuration request failed');
    ({ mode, zone } = await response.json());
    if (mode === 'live') {
      const to = localDay(Date.now(), zone);
      range = { from: shift(to, -29), to };
    }
    await refresh();
  } catch {
    failure = 'Dashboard configuration is unavailable. Start the application server with npm start.';
    render();
  }
}
void start();
