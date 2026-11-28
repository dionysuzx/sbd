<script lang="ts">
	import type { CalendarDate } from '#lib/calendar-date.js';
	import { bodyweightChartConfiguration } from '#lib/chart/bodyweight-chart.js';
	import Legend, { type LegendEntry } from '#lib/chart/Legend.svelte';
	import { lineChart } from '#lib/chart/line-chart.svelte.js';
	import { bodyweightAverageColor, bodyweightColor } from '#lib/chart/palette.js';
	import { strokeScaleFor } from '#lib/chart/stroke-scale.js';
	import type { WeightClass } from '#lib/competition/weight-class.js';
	import { formatKilograms, formatPounds } from '#lib/mass.js';
	import { summarizeBodyweight, targetBandWidthPounds, type WeighIn } from './weigh-in.js';

	type Props = {
		weighIns: readonly WeighIn[];
		meetDate: CalendarDate;
		weighInFloor: WeightClass;
		competitionClass: WeightClass;
	};

	let { weighIns, meetDate, weighInFloor, competitionClass }: Props = $props();

	let chartWidth = $state(0);

	const floorPounds = $derived(weighInFloor.limitPounds);
	const bandCeilingPounds = $derived(floorPounds + targetBandWidthPounds);
	const summary = $derived(summarizeBodyweight(weighIns, floorPounds));
	const classLimit = $derived(
		`${competitionClass.kilograms} kg class limit: ${competitionClass.limitPounds.toFixed(1)} lb`
	);
	const legendEntries = [
		{ kind: 'line', label: 'Bodyweight', color: bodyweightColor },
		{ kind: 'line', label: '7-day average', color: bodyweightAverageColor }
	] as const satisfies readonly LegendEntry[];
</script>

{#if summary}
	<p class="summary">
		<span>
			Latest: <strong>{formatPounds(summary.latest.pounds)} lb</strong>
			({formatKilograms(summary.latest.pounds)} kg)
		</span>
		<span>7-day average: <strong>{formatPounds(summary.sevenDayAverage)} lb</strong></span>
		<span>{summary.targetStatus}</span>
		<span>{classLimit}</span>
	</p>
	<div class="legends">
		<Legend entries={legendEntries} />
	</div>
	<div class="chart" role="img" aria-label="Bodyweight chart" bind:clientWidth={chartWidth}>
		<canvas
			{@attach lineChart(() =>
				bodyweightChartConfiguration({
					weighIns,
					meetDate,
					floorPounds,
					bandCeilingPounds,
					color: bodyweightColor,
					averageColor: bodyweightAverageColor,
					scale: strokeScaleFor(chartWidth)
				})
			)}
		></canvas>
	</div>
{:else}
	<p class="empty">No weigh-ins yet. The chart appears here once the first weigh-in is logged.</p>
{/if}

<style>
	.summary {
		display: flex;
		flex-wrap: wrap;
		gap: 6px 18px;
		margin: 0 0 10px;
		font-size: 0.95rem;
	}
</style>
