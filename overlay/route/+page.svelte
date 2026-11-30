<script lang="ts">
  import { page } from '$app/state';
  import FilterBar from '$lib/components/filters/FilterBar.svelte';
  import FilterGroup from '$lib/components/filters/FilterGroup.svelte';
  import TabStrip from '$lib/components/ui/TabStrip.svelte';
  import Badge from '$lib/components/ui/Badge.svelte';
  import Button from '$lib/components/ui/Button.svelte';
  import Card from '$lib/components/ui/Card.svelte';
  import Caption from '$lib/components/ui/Caption.svelte';
  import EmptyState from '$lib/components/ui/EmptyState.svelte';
  import Figures from '$lib/components/ui/Figures.svelte';
  import Sheet from '$lib/components/ui/Sheet.svelte';
  import Scale from '@lucide/svelte/icons/scale';
  import Ruler from '@lucide/svelte/icons/ruler';
  import Percent from '@lucide/svelte/icons/percent';
  import Activity from '@lucide/svelte/icons/activity';
  import { MICRO } from '$lib/components/ui/typography';
  import { withParams } from '$lib/utils/url';
  import { dailyStats, runChart } from '$lib/ow-more-charts/chart';
  import { charts } from '$lib/ow-more-charts/registry';
  import { loadLayout, saveLayout, type Layout } from '$lib/ow-more-charts/layout';
  import { emptyData, kinds, previous, shift, type Dataset, type Kind, type Query } from '$lib/ow-more-charts/data';
  import { monthlySteps } from '$lib/ow-more-charts/monthly-steps';
  import ChartCard from '$lib/ow-more-charts/components/ChartCard.svelte';
  import ProjectionCards from '$lib/ow-more-charts/components/ProjectionCards.svelte';
  import type { PageProps } from './$types';

  let { data }: PageProps = $props();
  const views = ['Body', 'On track', 'Personal pack', 'Goals', 'All charts', 'Activity', 'Sleep', 'Recovery', 'Workouts', 'Patterns'];
  const slug = (name: string) => name.toLowerCase().replaceAll(' ', '-');
  const hrefFor = (changes: Record<string, string | null>) => withParams(page.url, changes);
  const current = $derived(views.find(name => slug(name) === (page.url.searchParams.get('view') === 'projections' ? 'goals' : page.url.searchParams.get('view'))) ?? views[0]);
  const compare = $derived(page.url.searchParams.get('compare') === '1');
  const tabs = $derived(views.map(label => ({ label, href: hrefFor({ view: slug(label) }) })));
  const query: Query = $derived({ ...data.range, zone: data.zone, today: data.today, completeThrough: data.completeThrough, personal: data.personal });
  const earlier = $derived(compare ? previous(data.range) : undefined);
  const heading = $derived(current === 'On track' ? 'On track for the half marathon'
    : current === 'Personal pack' || current === 'Goals' ? current : current === 'All charts' ? 'All trends' : current + ' trends');
  const chartById = new Map(charts.map(chart => [chart.id, chart]));
  let layout = $state<Layout>({ order: charts.map(chart => chart.id), hidden: [], theme: 'light' });
  let open = $state(false);
  let standard = $state<Dataset>();
  let gymDataset = $state<Dataset>();
  const dataset = $derived(standard && {
    data: { ...standard.data, gym: gymDataset?.data.gym ?? [] },
    errors: { ...standard.errors, ...gymDataset?.errors },
  });
  let failure = $state(false);
  let retry = $state(0);
  let loaded = false;
  $effect(() => {
    if (loaded) return;
    layout = loadLayout(charts.map(chart => chart.id));
    loaded = true;
  });
  const selected = $derived.by(() => {
    if (current === 'On track') return charts.filter(chart => chart.half);
    const visible = layout.order.filter(id => !layout.hidden.includes(id)).flatMap(id => {
      const chart = chartById.get(id);
      return chart && (current === 'All charts' || (current === 'Personal pack' && chart.personal) ||
        chart.group === current || chart.alsoIn?.some(group => group === current)) ? [chart] : [];
    });
    if (current === 'Personal pack') visible.sort((a, b) => (a.packOrder ?? a.order) - (b.packOrder ?? b.order));
    return visible;
  });

  $effect(() => {
    const controller = new AbortController();
    const endpoint = data.endpoint;
    const start = earlier?.from ?? query.from;
    const end = query.to;
    void retry;
    standard = undefined;
    failure = false;
    const groups = new Map<number, Kind[]>();
    for (const kind of kinds) {
      if (kind === 'gym') continue;
      const lookback = Math.max(84, ...charts.filter(chart => chart.fetch.includes(kind))
        .map(chart => chart.lookback ?? 0));
      groups.set(lookback, [...(groups.get(lookback) ?? []), kind]);
    }
    const read = async ([days, group]: [number, Kind[]]) => {
      const params = new URLSearchParams({ from: shift(start, -days), to: end });
      for (const kind of group) params.append('kind', kind);
      const response = await fetch(endpoint + '?' + params, { signal: controller.signal });
      if (!response.ok) throw new Error('Could not load chart data');
      return { group, response: await response.json() as Dataset };
    };
    void Promise.all([...groups].map(read)).then(parts => {
      if (controller.signal.aborted) return;
      const combined: Dataset = { data: emptyData(), errors: {} };
      function merge<K extends Kind>(kind: K, part: Dataset) {
        combined.data[kind] = part.data[kind];
        if (part.errors[kind]) combined.errors[kind] = part.errors[kind];
      }
      for (const part of parts) for (const kind of part.group) merge(kind, part.response);
      standard = combined;
    }).catch(() => { if (!controller.signal.aborted) failure = true; });
    return () => controller.abort();
  });

  const includeGym = $derived(selected.some(chart => chart.fetch.includes('gym')));
  $effect(() => {
    gymDataset = undefined;
    if (!includeGym) return;
    const controller = new AbortController();
    const params = new URLSearchParams({ from: earlier?.from ?? query.from, to: query.to, kind: 'gym' });
    void retry;
    void fetch(data.endpoint + '?' + params, { signal: controller.signal }).then(response => {
      if (!response.ok) throw new Error('Could not load gym data.');
      return response.json() as Promise<Dataset>;
    }).then(result => {
      if (!controller.signal.aborted) gymDataset = result;
    }).catch(() => {
      if (!controller.signal.aborted) gymDataset = { data: emptyData(), errors: { gym: 'Could not load gym data.' } };
    });
    return () => controller.abort();
  });

  const names = [
    { id: 'weight', label: 'Weight', icon: Scale }, { id: 'height', label: 'Height', icon: Ruler },
    { id: 'body-fat', label: 'Body fat', icon: Percent }, { id: 'bmi', label: 'BMI', icon: Activity },
  ];
  const composition = $derived(names.map(item => {
    const chart = chartById.get(item.id);
    const plot = dataset && chart && runChart(chart, dataset.data, query);
    const stats = plot && dailyStats(plot);
    return { ...item, value: stats ? stats.latest.value.toLocaleString(undefined, { maximumFractionDigits: 1 }) + ' ' + (plot?.unit ?? '') : '—',
      note: stats?.latest.day ?? (dataset?.errors.body ? 'Could not load' : 'No reading in this period') };
  }));
  function move(id: string, change: number) {
    const affected = layout.order.indexOf(id);
    if (affected + change < 0 || affected + change >= layout.order.length) return;
    const order = layout.order.slice();
    [order[affected], order[affected + change]] = [order[affected + change], order[affected]];
    layout.order = order;
    saveLayout(layout);
  }
  function toggle(id: string) {
    layout.hidden = layout.hidden.includes(id) ? layout.hidden.filter(item => item !== id) : [...layout.hidden, id];
    saveLayout(layout);
  }
</script>

<svelte:head><title>More Charts · Open Wearables</title></svelte:head>

<div class="flex min-w-0 flex-col gap-5" data-more-charts>
  <TabStrip label="Chart views" {tabs} active={hrefFor({ view: slug(current) })} />
  <FilterBar period={data.period} {hrefFor} providers={[]} labelFor={key => key} selected="" periodLabel="Trend period">
    <FilterGroup label="Charts">
      <div class="flex flex-wrap gap-2">
        <a href={hrefFor({ compare: compare ? null : '1' })} data-sveltekit-noscroll
          class="rounded-lg border border-border px-3 py-1 text-xs text-secondary-foreground hover:bg-surface-muted"
          aria-current={compare ? 'true' : undefined}>{compare ? 'Hide previous period' : 'Compare previous period'}</a>
        <Button size="sm" variant="outline" onclick={() => open = true}>Customize</Button>
      </div>
    </FilterGroup>
  </FilterBar>
  {#if data.period.mode === 'all' || data.limited}
    <p class={MICRO}>Charts show up to 366 days at a time. Choose a range to review an earlier period.</p>
  {/if}
  {#if earlier}<p class={MICRO}>Previous period · {earlier.from} – {earlier.to}</p>{/if}
  {#if current === 'Body' && dataset}<Figures figures={composition} label="Body composition" />{/if}

  <div class="flex items-center gap-2">
    <h2><Caption>{heading}</Caption></h2>
    {#if current !== 'Goals'}<Badge>{selected.length} charts</Badge>{/if}
  </div>
  {#if current === 'On track'}
    <p class={MICRO}>Colours compare available readings with the configured thresholds. Each chart shows its own status.</p>
  {/if}
  {#if failure}
    <Card><EmptyState title="Could not load chart data">
      <Button variant="outline" size="sm" onclick={() => retry++}>Retry</Button>
    </EmptyState></Card>
  {:else if !dataset}
    <Card><p role="status" class={MICRO}>Loading charts…</p></Card>
  {:else if current === 'Goals'}
    {#key data.developer.id + ':' + data.user.id}
      <ProjectionCards dataset={dataset.data} {query} goals={data.personal.targets} weights={data.personal.weightGoalsKg} scope={data.developer.id + ':' + data.user.id} />
    {/key}
  {:else if selected.length === 0}
    <Card><EmptyState title="No visible charts" description="Use Customize to show charts in this view." /></Card>
  {:else}
    <div class="grid min-w-0 gap-3 lg:grid-cols-2">
      {#each selected as chart (chart.id)}
        {@const plot = runChart(chart, dataset.data, query)}
        {@const before = earlier ? runChart(chart, dataset.data, { ...query, ...earlier }) : undefined}
        {@const errors = chart.fetch.flatMap(kind => dataset?.errors[kind] ? [dataset.errors[kind]!] : [])}
        <div class={chart.wide || chart.id === 'monthly-steps' ? 'min-w-0 lg:col-span-2' : 'min-w-0'}>
          {#if chart.fetch.includes('gym') && !gymDataset}
            <Card title={chart.title}><p role="status" class={MICRO}>Loading gym data…</p></Card>
          {:else}
            <ChartCard {chart} {plot} {before} {query} {errors}
              months={chart.id === 'monthly-steps' ? monthlySteps(dataset.data, query) : undefined} />
          {/if}
        </div>
      {/each}
    </div>
  {/if}
</div>

<Sheet bind:open title="Customize charts">
  <div class="flex flex-col divide-y divide-border px-4">
    {#each layout.order as id, index (id)}
      {@const chart = chartById.get(id)!}
      <div class="flex items-center gap-2 py-2">
        <label class="flex grow items-center gap-2 text-sm">
          <input type="checkbox" checked={!layout.hidden.includes(id)} onchange={() => toggle(id)} />
          {chart.title}
        </label>
        <Button variant="outline" size="sm" disabled={index === 0} aria-label={'Move ' + chart.title + ' up'}
          onclick={() => move(id, -1)}>↑</Button>
        <Button variant="outline" size="sm" disabled={index === layout.order.length - 1}
          aria-label={'Move ' + chart.title + ' down'} onclick={() => move(id, 1)}>↓</Button>
      </div>
    {/each}
  </div>
</Sheet>
