<script lang="ts">
  import Badge from '$lib/components/ui/Badge.svelte';
  import { MICRO } from '$lib/components/ui/typography';
  import { coverageText } from '../chart';
  import type { monthlySteps } from '../monthly-steps';

  let { months }: { months: ReturnType<typeof monthlySteps> } = $props();
  const fmt = (value: number | null, precision = 0) => value === null ? '—' :
    value.toLocaleString(undefined, { maximumFractionDigits: precision });
</script>

<div class="overflow-x-auto">
  <table class="w-full text-left text-xs tabular-nums" aria-label="Monthly steps">
    <thead class="text-muted-foreground"><tr>
      <th class="pr-3 py-2">Month</th><th class="pr-3">Mean daily steps</th><th class="pr-3">Days</th>
      <th class="pr-3">Prior mean</th><th>MoM</th>
    </tr></thead>
    <tbody>
      {#each months as row (row.month)}
        <tr class="border-t border-border">
          <th scope="row" class="py-2 pr-3 font-medium">{row.month}
            {#if row.partial}<Badge>Partial</Badge><span class="block {MICRO}">Through {row.through}</span>{/if}
          </th>
          <td>{fmt(row.avg)}</td><td>{coverageText({ label: '', observed: row.count, days: row.days, mean: true })}</td>
          <td>{fmt(row.priorAvg)}<span class="block {MICRO}">{coverageText({ label: '', observed: row.priorCount, days: row.priorDays, mean: true })}</span></td>
          <td>{row.change !== null && row.change > 0 ? '+' : ''}{fmt(row.change, 1)}{row.change === null ? '' : '%'}</td>
        </tr>
      {/each}
    </tbody>
  </table>
</div>
<p class={MICRO}>Recorded days only. Partial months use the same cutoff day in the prior month.</p>
