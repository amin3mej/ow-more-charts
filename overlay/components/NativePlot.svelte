<script lang="ts">
  import LineChart from '$lib/components/charts/LineChart.svelte';
  import { tones } from '$lib/charts/palette';
  import { MICRO } from '$lib/components/ui/typography';
  import type { Plot } from '../chart';
  import { nativeGeometry } from '../native-geometry';

  let { plot, previous, label }: { plot: Plot; previous?: Plot; label: string } = $props();
  const geometry = $derived(nativeGeometry(plot, previous));
  const colourFor = $derived(tones([...new Set(geometry.series.map(line => line.type))]));
  const format = (value: number) => {
    if (plot.clock) {
      const minutes = ((Math.round(value * 60) % 1440) + 1440) % 1440;
      return String(Math.floor(minutes / 60)).padStart(2, '0') + ':' + String(minutes % 60).padStart(2, '0');
    }
    return value.toLocaleString(undefined, { maximumFractionDigits: 2 });
  };
</script>

{#if geometry.series.length}
  <p class={MICRO}>{plot.unit}{plot.xUnit ? ' · horizontal axis: ' + plot.xUnit : ''}</p>
  <LineChart series={geometry.series} zones={null} from={geometry.from} to={geometry.to}
    detail={geometry.detail} formatTime={geometry.formatTime} {colourFor} {format} shared {label} />
{/if}
