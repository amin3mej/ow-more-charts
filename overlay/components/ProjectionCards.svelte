<script lang="ts">
  import Alert from '$lib/components/ui/Alert.svelte';
  import Badge from '$lib/components/ui/Badge.svelte';
  import Button from '$lib/components/ui/Button.svelte';
  import Card from '$lib/components/ui/Card.svelte';
  import DialogActions from '$lib/components/ui/DialogActions.svelte';
  import EmptyState from '$lib/components/ui/EmptyState.svelte';
  import FieldGroups from '$lib/components/ui/FieldGroups.svelte';
  import FilterSelect from '$lib/components/ui/FilterSelect.svelte';
  import NumberField from '$lib/components/ui/NumberField.svelte';
  import Segmented from '$lib/components/ui/Segmented.svelte';
  import Sheet from '$lib/components/ui/Sheet.svelte';
  import TextField from '$lib/components/ui/TextField.svelte';
  import { MICRO } from '$lib/components/ui/typography';
  import { showDecimal } from '$lib/utils/format';
  import { completedEnd, type Data, type Query } from '../data';
  import { includeWeightGoals, isGoal, projectionMetrics, type Goal, type ProjectionMetric } from '../personal-config';
  import { fitProjection, metricDetails, metricReadings, projectionPlot, type FitWindow } from '../projections';
  import ChartCard from './ChartCard.svelte';

  let { dataset, query, goals, weights, scope }: { dataset: Data; query: Query; goals: Goal[]; weights: number[]; scope: string } = $props();
  const windows = [4, 8, 12].map(value => ({ value: String(value), label: value + ' weeks' }));
  const metrics = projectionMetrics.map(value => ({ value, label: metricDetails[value][0] }));
  const directions = [{ value: 'at-most', label: 'At most' }, { value: 'at-least', label: 'At least' }];
  const key = $derived('ow-more-charts.goals.v2:' + scope);
  const asOf = $derived(completedEnd(query));
  let stored = $state<Goal[]>();
  const active = $derived(stored ?? includeWeightGoals(goals, weights));
  let window = $state<FitWindow>(8);
  let open = $state(false);
  let index = $state(-1);
  let metric = $state<ProjectionMetric>('weight');
  let target = $state<number | null>(null);
  let by = $state('');
  let direction = $state<Goal['direction']>('at-most');
  let error = $state('');

  function readGoals(key: string) {
    const saved: unknown = JSON.parse(localStorage.getItem(key) ?? 'null');
    return Array.isArray(saved) && saved.every(isGoal) ? saved : undefined;
  }

  $effect(() => {
    try {
      const saved = readGoals(key);
      const legacy = saved ? undefined : readGoals('ow-more-charts.goals.v1:' + scope);
      stored = saved ?? (legacy ? includeWeightGoals(legacy, weights) : undefined);
    } catch {
      stored = undefined;
    }
  });

  function edit(position: number) {
    const goal = active[position];
    index = position;
    metric = goal?.metric ?? 'weight';
    target = goal?.target ?? null;
    by = goal?.by ?? '';
    direction = goal?.direction ?? 'at-most';
    error = '';
    open = true;
  }

  function persist(next: Goal[]) {
    try {
      localStorage.setItem(key, JSON.stringify(next));
      stored = next;
      open = false;
    } catch {
      error = 'This browser could not save the goal.';
    }
  }

  function save(event: SubmitEvent) {
    event.preventDefault();
    const goal = { metric, target, direction, ...(by ? { by } : {}) };
    if (!isGoal(goal)) {
      error = 'Enter a positive target and a valid date if you set one.';
      return;
    }
    const next = [...active];
    if (index === -1) next.push(goal);
    else next[index] = goal;
    persist(next);
  }

  function selectWindow(value: string) {
    if (value === '4' || value === '8' || value === '12') window = Number(value) as FitWindow;
  }

  function dateRange(fit: NonNullable<ReturnType<typeof fitProjection>>) {
    if (!fit.dates?.optimistic) return 'Unavailable within one year';
    if (!fit.dates.pessimistic) return fit.dates.optimistic + ' or later · slower trend may not reach it';
    return fit.dates.optimistic === fit.dates.pessimistic ? fit.dates.optimistic :
      fit.dates.optimistic + ' to ' + fit.dates.pessimistic;
  }
</script>

<div class="flex flex-wrap items-center justify-between gap-2">
  <Segmented label="Projection window" items={windows} selected={String(window)} onselect={selectWindow} />
  <Button variant="outline" size="sm" onclick={() => edit(-1)}>Add goal</Button>
</div>
{#if !active.length}
  <Card><EmptyState title="No projection goals yet" description="Add a goal to estimate when the current trend might reach it." /></Card>
{/if}

{#each active as goal, position (position)}
  {@const series = metricReadings(goal.metric, dataset, { ...query, to: asOf })}
  {@const latest = series.rows.reduce<(typeof series.rows)[number] | undefined>((latest, row) => !latest || row.date >= latest.date ? row : latest, undefined)}
  {@const fit = fitProjection(series.rows, asOf, goal, window)}
  {@const plot = projectionPlot(series.rows, asOf, goal, series.unit, fit, window)}
  {@const description = (goal.direction === 'at-most' ? 'At most ' : 'At least ') + showDecimal(goal.target, 2) +
    ' ' + series.unit + (goal.by ? ' by ' + goal.by : '')}
  {#snippet editGoal()}
    <Button variant="outline" size="sm" aria-label={'Edit ' + series.label + ' goal'} onclick={() => edit(position)}>Edit goal</Button>
  {/snippet}
  <Card title={series.label + ' goal'} {description} action={editGoal} bodyClass="flex flex-col gap-3">
    <p class={MICRO}>
      {latest ? 'Current ' + showDecimal(latest.value, 2) + ' ' + series.unit + ' on ' + latest.date + '.' : 'No current reading.'}
      Confidence · {fit ? (fit.sparse ? 'Low' : 'Moderate') : 'Insufficient data'}.
    </p>
    {#if fit}
      {#if fit.reached}
        <div><Badge tone="success">Latest reading meets goal</Badge></div>
      {:else if fit.direction === 'away from target'}
        <div><Badge tone="warning">Not on track · trending away</Badge></div>
      {:else if fit.direction === 'flat'}
        <div><Badge tone="warning">Not on track · flat trend</Badge></div>
      {:else if fit.deadlineMiss}
        <div><Badge tone="warning">Not on track for the deadline</Badge></div>
      {/if}
      <FieldGroups groups={[
        { title: 'Crossing estimate', fields: [
          { label: 'Estimated date', value: fit.reached ? 'Already met' : fit.dates?.estimate ?? 'Unavailable within one year' },
          { label: 'Estimated range', value: fit.reached ? '—' : dateRange(fit) },
        ] },
        { title: 'Rate · ' + (goal.metric === 'body_fat_percentage' ? 'percentage points' : series.unit) + ' per week', fields: [
          { label: 'Current rate', value: showDecimal(fit.slope, 2) },
          ...(goal.by ? [{ label: 'Rate needed', value: fit.needed === null ? 'Deadline reached' : showDecimal(fit.needed, 2) }] : []),
        ] },
      ]} />
      <p class={MICRO}>{fit.sampleWeeks} weeks with readings in the {window}-week window.
        {fit.sparse ? 'Sparse coverage makes the estimate less reliable. ' : ''}The range is an estimate based on observed variability.</p>
    {:else}
      <EmptyState title="Insufficient readings for a projection" description="Weekly rate and estimated date require three weeks with readings spanning at least two weeks." />
    {/if}
    {#if !plot.missing.length}
      <ChartCard chart={{ id: 'projection-' + position, title: window + '-week trend',
          description: fit ? 'Observed values, a robust fit, and the target.' : 'Observed values and the target.' }}
        {plot} {query} errors={[]} />
    {/if}
  </Card>
{/each}

<Sheet bind:open title={index === -1 ? 'Add goal' : 'Edit goal'}>
  <form onsubmit={save} class="flex flex-col gap-4 px-4 pb-2">
    {#if error}<Alert>{error}</Alert>{/if}
    <FilterSelect label="Metric" value={metric} options={metrics}
      onselect={value => { metric = value as ProjectionMetric; }} />
    <FilterSelect label="Target direction" value={direction} options={directions}
      onselect={value => { direction = value === 'at-least' ? 'at-least' : 'at-most'; }} />
    <NumberField label="Target value" bind:value={target} step={0.01} unit={metricDetails[metric][1]} />
    <TextField label="Target date (optional)" type="date" bind:value={by} />
    <p class={MICRO}>Edits are saved in this browser for this portal account and selected user.</p>
    {#if index !== -1}
      <div><Button variant="outline" size="sm" onclick={() => persist(active.filter((_, i) => i !== index))}>Remove goal</Button></div>
    {/if}
    <DialogActions oncancel={() => open = false} submitting={false} submitLabel="Save goal" busyLabel="Saving…" />
  </form>
</Sheet>
