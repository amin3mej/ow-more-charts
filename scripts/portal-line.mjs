import { readFile, writeFile } from 'node:fs/promises';

// Optional chart features for this tab. Existing callers retain the original defaults.
export async function extendLineChart(path) {
  let source = await readFile(path, 'utf8');
  const replace = (anchor, value) => {
    if (!source.includes(anchor)) throw new Error('The pinned LineChart anchor was not found.');
    source = source.replace(anchor, value);
  };
  if (source.includes('more-charts-detail-v2')) return;
  if (!source.includes('more-charts-detail-v1')) {
    replace('shared = false', 'shared = false,\n\t\tdetail');
    replace('shared?: boolean;', `shared?: boolean;
		// more-charts-detail-v1: optional geometry for sparse, projected and flagged timelines.
		detail?: {
			segments: Record<string, Line['points'][]>;
			markers: string[];
			dashed: string[];
			flag?: Line['points'];
			band?: { low: Line['points']; high: Line['points'] }[];
		};`);
    replace('path: linePath(entry.points, { from, to }, range, CHART_BOX)', `path: (detail?.segments[entry.label] ?? [entry.points])
				.map(points => linePath(points, { from, to }, range, CHART_BOX)).join(' ')`);
    replace('{Math.round(first.high)}', '{detail ? format(first.high, first.unit) : Math.round(first.high)}');
    replace('{Math.round(first.low)}', '{detail ? format(first.low, first.unit) : Math.round(first.low)}');
    replace('\t\t\t{#each scaled as entry', `			{#if whole && detail?.band}
				{#each detail.band as component, i (i)}
					{@const low = linePath(component.low, { from, to }, whole, CHART_BOX)}
					{@const high = linePath([...component.high].reverse(), { from, to }, whole, CHART_BOX)}
					<path d={low + ' ' + high.replace(/^M/, 'L') + ' Z'} fill="var(--color-primary)" opacity="0.14" />
				{/each}
			{/if}
			{#each scaled as entry`);
    replace('stroke-dasharray={entry.dash || undefined}', "stroke-dasharray={detail?.dashed.includes(entry.label) ? '5 3' : entry.dash || undefined}");
    replace('\t\t\t{/each}\n\n\t\t\t{#if hovered', `				{#if detail?.markers.includes(entry.label)}
					{@const y = scaleY(entry.low, entry.high, CHART_BOX)}
					{#each entry.points as point, i (i)}
						<line x1={x(point.at)} x2={x(point.at) + 0.01} y1={y(point.value)} y2={y(point.value)}
							stroke={colourFor(entry.type)} stroke-width="5" stroke-linecap="round" vector-effect="non-scaling-stroke" />
					{/each}
				{/if}
			{/each}
			{#if whole && detail?.flag}
				{@const y = scaleY(whole.low, whole.high, CHART_BOX)}
				{#each detail.flag as point, i (i)}
					<line x1={x(point.at)} x2={x(point.at) + 0.01} y1={y(point.value)} y2={y(point.value)}
						stroke="var(--color-danger)" stroke-width="7" stroke-linecap="round" vector-effect="non-scaling-stroke" />
				{/each}
			{/if}

			{#if hovered`);
  }
  replace('more-charts-detail-v1', 'more-charts-detail-v2');
  replace('dashed: string[];', 'dashed: string[];\n\t\t\tmuted?: string[];');
  replace('stroke={colourFor(entry.type)} stroke-width="5"',
    'stroke={colourFor(entry.type)} opacity={detail?.muted?.includes(entry.label) ? 0.45 : undefined} stroke-width="5"');
  await writeFile(path, source);
}
