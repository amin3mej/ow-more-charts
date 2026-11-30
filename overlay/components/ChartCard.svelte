<script lang="ts">
  import Badge from '$lib/components/ui/Badge.svelte';
  import Button from '$lib/components/ui/Button.svelte';
  import Card from '$lib/components/ui/Card.svelte';
  import EmptyState from '$lib/components/ui/EmptyState.svelte';
  import { MICRO } from '$lib/components/ui/typography';
  import Heatmap from '$lib/components/summary/Heatmap.svelte';
  import type { DataTimeline } from '$lib/summary/types';
  import { coverageText, dailyStats, type Chart, type Plot } from '../chart';
  import type { Query } from '../data';
  import { exportCsv } from '../exports';
  import type { monthlySteps } from '../monthly-steps';
  import NativePlot from './NativePlot.svelte';
  import MonthlyTable from './MonthlyTable.svelte';
  import { exportCoveragePng, exportSvgPng } from './svg-export';

  let { chart, plot, before, query, errors, months }: {
    chart: Pick<Chart, 'id' | 'title' | 'description' | 'showStats'>;
    plot: Plot; before?: Plot; query: Query; errors: string[]; months?: ReturnType<typeof monthlySteps>;
  } = $props();
  const hasValues = (variant?: Plot) => !!variant?.rows.some(row => row.values.some(value => value !== null));
  const selected = $derived(hasValues(plot) ? plot : hasValues(before) ? before : undefined);
  const tableOnly = $derived(Boolean(plot.table));
  const coverageCaptions = $derived((plot.coverage ?? []).map(coverageText));
  const previousCoverage = $derived((before?.coverage ?? []).map(entry => 'Previous ' + coverageText(entry)));
  const stats = $derived(chart.showStats ? dailyStats(plot) : undefined);
  const tone = { green: 'success', amber: 'warning', red: 'danger', neutral: 'neutral' } as const;
  const stateText = { green: 'On track', amber: 'Review', red: 'Threshold crossed', neutral: 'Insufficient data' };
  let frame = $state<HTMLDivElement>();
  let exportError = $state('');
  const fmt = (n: number) => n.toLocaleString(undefined, { maximumFractionDigits: 1 });
  function download() {
    if (!frame || !selected) return;
    if (chart.id === 'coverage') {
      exportCoveragePng(frame, chart.title, before && before !== selected ? [selected, before] : [selected]);
      return;
    }
    const svgs = [...frame.querySelectorAll('svg')];
    if (!svgs.length) return;
    void exportSvgPng(svgs, chart.id, chart.title, query.from + ' – ' + query.to + ' · ' + plot.unit)
      .catch(() => { exportError = 'Could not export this chart as PNG.'; });
  }
  function coverage(variant: Plot): DataTimeline {
    return { bucket: 'day', group_by: 'series_type', series: variant.names.slice(1).map((name, i) => ({
      key: name, metric: name,
      buckets: variant.rows.flatMap(row => row.values[i + 1] ? [[row.label, 1] as [string, number]] : []),
    })) };
  }
  const period = (variant: Plot) => ({ mode: 'range' as const, from: variant.rows[0]?.label ?? query.from,
    to: variant.rows.at(-1)?.label ?? query.to });
</script>

<div data-chart={chart.id} class="min-w-0">
  {#snippet actions()}
    <div class="flex gap-1">
      {#if selected && !tableOnly}
        <Button variant="outline" size="sm" aria-label={'Export ' + chart.title + ' as PNG'} onclick={download}>PNG</Button>
      {/if}
      <Button variant="outline" size="sm" aria-label={'Export ' + chart.title + ' as CSV'}
        onclick={() => exportCsv(chart.id, plot, before)}>CSV</Button>
    </div>
  {/snippet}
  <Card title={chart.title} description={chart.description} action={actions} bodyClass="flex flex-col gap-3">
    {#if plot.status}
      <div class="flex flex-wrap items-center gap-2" data-tone={plot.status.tone}>
        <Badge tone={tone[plot.status.tone]}>{stateText[plot.status.tone]}</Badge>
        <span class={MICRO}>{plot.status.text}</span>
      </div>
    {/if}
    {#if errors.length}<p class="text-xs text-danger">{errors.join(' ')}</p>{/if}
    {#if exportError}<p class="text-xs text-danger">{exportError}</p>{/if}
    {#if stats}
      <dl class="grid grid-cols-4 gap-2 tabular-nums">
        {#each [['Latest', fmt(stats.latest.value)], ['Low', fmt(stats.low)], ['High', fmt(stats.high)], ['Recorded days', String(stats.days)]] as entry (entry[0])}
          <div><dt class={MICRO}>{entry[0]}</dt><dd class="text-sm font-medium">{entry[1]}</dd></div>
        {/each}
      </dl>
    {/if}
    {#each plot.notes ?? [] as note}<p class={MICRO}>{note}</p>{/each}
    {#each [coverageCaptions, previousCoverage] as entries}
      {#if entries.length > 8}
        <details class={MICRO}>
          <summary>Recorded days by group{entries.some(item => item.includes('sparse mean')) ? ' · includes sparse means' : ''}</summary>
          <p>{entries.join(' / ')}</p>
        </details>
      {:else if entries.length}
        <p class={MICRO}>{entries.join(' / ')}</p>
      {/if}
    {/each}
    {#if selected && tableOnly}
      {#each [plot, before] as variant, index}
        {#if variant?.table?.rows.length}
          {#if index > 0}<p class={MICRO}>Previous period</p>{/if}
          <div class="overflow-x-auto">
            <table class="w-full text-left text-xs tabular-nums" aria-label={chart.title}>
              <thead class="text-muted-foreground"><tr>
                {#each variant.table.columns as column}<th scope="col" class="py-2 pr-3">{column}</th>{/each}
              </tr></thead>
              <tbody>{#each variant.table.rows as row}
                <tr class="border-t border-border">
                  <th scope="row" class="py-2 pr-3 font-medium">{row[0]}</th>
                  {#each row.slice(1) as cell}<td class="pr-3">{cell}</td>{/each}
                </tr>
              {/each}</tbody>
            </table>
          </div>
        {/if}
      {/each}
    {:else if selected}
      {#if plot.missing.length && !errors.length}<p class={MICRO}>Missing in selected period · {plot.missing.join(', ')}</p>{/if}
      {#if selected === before}<p class={MICRO}>Previous period</p>{/if}
      <div class="flex min-w-0 flex-col gap-2" bind:this={frame}>
        {#if chart.id === 'coverage'}
          <Heatmap timeline={coverage(selected)} period={period(selected)} labelFor={key => key} />
        {:else}
          <NativePlot plot={selected} previous={selected === plot && plot.comparison !== 'separate' ? before : undefined}
            label={chart.title} />
        {/if}
      {#if before && before !== selected && plot.comparison === 'separate' && hasValues(before)}
        <p class={MICRO}>Previous period</p>
        {#if chart.id === 'coverage'}
          <Heatmap timeline={coverage(before)} period={period(before)} labelFor={key => key} />
        {:else}
          <NativePlot plot={before} label={chart.title + ' for previous period'} />
        {/if}
      {/if}
      </div>
    {:else if !errors.length}
      <EmptyState title="No readings in this period" description={'Missing · ' + plot.missing.join(', ')} />
    {/if}
    {#if months}<MonthlyTable {months} />{/if}
  </Card>
</div>
