<script lang="ts">
  import Card from '$lib/components/ui/Card.svelte';
  import EmptyState from '$lib/components/ui/EmptyState.svelte';
  import { MICRO } from '$lib/components/ui/typography';
  import type { Data, Query } from '../data';
  import type { Goal } from '../personal-config';
  import { fitProjection, metricReadings, projectionPlot } from '../projections';
  import ChartCard from './ChartCard.svelte';

  let { dataset, query, goals }: { dataset: Data; query: Query; goals: Goal[] } = $props();
  const windows = [4, 8, 12] as const;
  const format = (value: number | null) => value === null ? '—' : value.toLocaleString(undefined, { maximumFractionDigits: 2 });
</script>

{#if !goals.length}
  <Card><EmptyState title="No projection targets configured" description="Set dated targets in the private per-user chart configuration, then reload the portal." /></Card>
{/if}
{#each goals as goal, index (index)}
  {@const metric = metricReadings(goal.metric, dataset, query)}
  {@const fits = windows.map(window => ({ window, fit: fitProjection(metric.rows, query.to, goal, window) }))}
  {@const primary = fits.find(row => row.window === 8)?.fit ?? fits.find(row => row.window === 12)?.fit ?? fits[0].fit}
  <Card title={metric.label + ' target'}
    description={(goal.direction === 'at-most' ? 'At most ' : 'At least ') + format(goal.target) + ' ' + metric.unit + ' by ' + goal.by}
    bodyClass="flex flex-col gap-3">
    {#if primary}
      <div class="overflow-x-auto">
        <table class="w-full text-left text-xs tabular-nums" aria-label={metric.label + ' projection fits'}>
          <thead class="text-muted-foreground"><tr>
            <th class="py-2 pr-3">Fit</th><th class="pr-3">Trend / week</th><th class="pr-3">Needed / week</th>
            <th class="pr-3">Direction</th><th>Due-date estimate</th>
          </tr></thead>
          <tbody>
            {#each fits as row (row.window)}
              <tr class="border-t border-border">
                <th scope="row" class="py-2 pr-3 font-medium">{row.window} weeks</th>
                {#if row.fit}
                  <td>{format(row.fit.slope)}</td><td>{format(row.fit.needed)}</td><td>{row.fit.direction}</td>
                  <td>{row.fit.due ? format(row.fit.due.center) + ' (' + format(row.fit.due.low) + '–' + format(row.fit.due.high) + ')' : 'Past deadline'}</td>
                {:else}
                  <td colspan="4" class="text-muted-foreground">Insufficient readings</td>
                {/if}
              </tr>
            {/each}
          </tbody>
        </table>
      </div>
      <p class={MICRO}>Latest {format(primary.latest.value)} {metric.unit} on {primary.latest.date}.
        {primary.reached ? 'Latest reading meets the target.' : ''}
        The shaded range estimates uncertainty from observed variability.</p>
      <ChartCard chart={{ id: 'projection-' + index, title: primary.span + '-week trend', description: 'Observed values and a robust fit in ' + metric.unit + '.' }}
        plot={projectionPlot(metric.rows, query.to, goal, metric.unit, primary)} {query} errors={[]} />
    {:else}
      <EmptyState title="Insufficient readings for a projection" description="At least three distinct weekly groups spanning two weeks are required within a fit window." />
    {/if}
  </Card>
{/each}
