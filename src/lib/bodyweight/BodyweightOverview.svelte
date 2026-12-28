<script lang="ts">
	import { bodyweightChartConfiguration } from '#lib/chart/bodyweight-chart.js';
	import Legend, { type LegendEntry } from '#lib/chart/Legend.svelte';
	import { lineChart } from '#lib/chart/line-chart.svelte.js';
	import { bodyweightAverageColor, bodyweightColor, glideColor } from '#lib/chart/palette.js';
	import { strokeScaleFor } from '#lib/chart/stroke-scale.js';
	import type { WeightClass } from '#lib/competition/weight-class.js';
	import { formatKilograms, formatPounds } from '#lib/mass.js';
	import { glidePoundsPerWeek, paceStatus, type BodyweightGoal } from './glide-path.js';
	import { chartRanges, summarizeBodyweight, type ChartRange, type WeighIn } from './weigh-in.js';
	import { dayNumber, formatShortDay } from '#lib/calendar-date.js';

	type Props = {
		weighIns: readonly WeighIn[];
		goal: BodyweightGoal;
		competitionClass: WeightClass;
	};

	let { weighIns, goal, competitionClass }: Props = $props();

	let chartWidth = $state(0);
	let range = $state<ChartRange>('recent');

	const summary = $derived(summarizeBodyweight(weighIns));
	const pace = $derived(
		summary ? paceStatus(goal, summary.sevenDayAverage, summary.latest.date) : undefined
	);
	const paceText = $derived.by(() => {
		if (!pace) return '';
		const delta = Math.abs(pace.deltaPounds);
		const glide = `${formatPounds(pace.glidePounds)} lb glide`;
		if (delta < 0.05) return `On pace with the ${glide}`;
		const direction = pace.deltaPounds > 0 ? 'above' : 'below';
		const prefix =
			pace.kind === 'on-pace' ? 'On pace · ' : pace.kind === 'above' ? 'Ahead · ' : 'Behind · ';
		return `${prefix}${formatPounds(delta)} lb ${direction} the ${glide}`;
	});
	const goalDay = $derived(formatShortDay(dayNumber(goal.meet.date)));
	const goalDate = $derived(`${goalDay}, ${goal.meet.date.slice(0, 4)}`);
	const goalText = $derived(
		`Goal: ${formatPounds(goal.targetPounds)} lb by ${goal.meet.name} (${goalDate}) · +${glidePoundsPerWeek(goal).toFixed(1)} lb/week`
	);
	const classLimit = $derived(
		`${competitionClass.kilograms} kg class limit: ${competitionClass.limitPounds.toFixed(1)} lb`
	);
	const rangeLabels = $derived<Record<ChartRange, string>>({
		recent: 'Recent',
		full: `To ${goalDay}`
	});
	const legendEntries = $derived([
		{ kind: 'line', label: 'Bodyweight', color: bodyweightColor },
		{ kind: 'line', label: '7-day average', color: bodyweightAverageColor },
		{
			kind: 'line',
			label: `Glide path ±${goal.bufferPounds} lb`,
			color: glideColor,
			dash: [6, 4]
		}
	] as const satisfies readonly LegendEntry[]);
</script>

{#if summary}
	<p class="summary">
		<span>
			Latest: <strong>{formatPounds(summary.latest.pounds)} lb</strong>
			({formatKilograms(summary.latest.pounds)} kg)
		</span>
		<span>7-day average: <strong>{formatPounds(summary.sevenDayAverage)} lb</strong></span>
		<span class="pace" data-pace={pace?.kind}>{paceText}</span>
		<span>{goalText}</span>
		<span>{classLimit}</span>
	</p>
	<div class="toolbar">
		<div class="legends">
			<Legend entries={legendEntries} />
		</div>
		<div class="ranges" role="group" aria-label="Chart range">
			{#each chartRanges as option (option)}
				<button type="button" aria-pressed={range === option} onclick={() => (range = option)}>
					{rangeLabels[option]}
				</button>
			{/each}
		</div>
	</div>
	<div class="chart" role="img" aria-label="Bodyweight chart" bind:clientWidth={chartWidth}>
		<canvas
			{@attach lineChart(() =>
				bodyweightChartConfiguration({
					weighIns,
					goal,
					range,
					color: bodyweightColor,
					averageColor: bodyweightAverageColor,
					scale: strokeScaleFor(chartWidth),
					chartWidth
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

	.pace[data-pace='on-pace'] {
		color: #047857;
	}

	.pace[data-pace='above'],
	.pace[data-pace='below'] {
		color: #b45309;
	}

	.toolbar {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		justify-content: space-between;
		gap: 8px 12px;
		margin: 0 0 8px;
	}

	.toolbar .legends {
		margin: 0;
	}

	.ranges {
		display: inline-flex;
		border: 1px solid var(--border);
		border-radius: 999px;
		overflow: hidden;
		background: #f3f4f6;
	}

	.ranges button {
		border: 0;
		background: transparent;
		color: var(--muted);
		font: inherit;
		font-size: 0.85rem;
		font-weight: 600;
		padding: 4px 12px;
		cursor: pointer;
	}

	.ranges button[aria-pressed='true'] {
		background: #111827;
		color: #fff;
	}
</style>
