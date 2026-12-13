<script lang="ts">
	import { formatWeekdayDate, type CalendarDate } from '#lib/calendar-date.js';
	import type { Meet } from '#lib/competition/meet.js';
	import LinkedText from './LinkedText.svelte';
	import MeetDayPlan from './MeetDayPlan.svelte';
	import Plates from './Plates.svelte';
	import { barLabels, describeLoad } from './plates.js';
	import { describeIntensity } from './intensity.js';
	import {
		describeDose,
		describeRpe,
		describeWeek,
		weekIndexFor,
		type TrainingBlock
	} from './training-week.js';

	type Props = {
		block: TrainingBlock;
		meet: Meet;
		today: CalendarDate;
	};

	let { block, meet, today }: Props = $props();

	const weeks = $derived(block.weeks);

	let chosen = $state<number>();
	const index = $derived(chosen ?? weekIndexFor(weeks, today));
	const week = $derived(weeks[index]);
</script>

{#if week}
	<p class="block-name">{block.name}</p>
	{#if block.note}
		<p class="week-note"><LinkedText text={block.note} /></p>
	{/if}
	<nav aria-label="Training weeks">
		<button
			type="button"
			aria-label="Previous week"
			disabled={index === 0}
			onclick={() => (chosen = index - 1)}>‹</button
		>
		<h3 aria-live="polite">{describeWeek(block, index, meet)}</h3>
		<button
			type="button"
			aria-label="Next week"
			disabled={index === weeks.length - 1}
			onclick={() => (chosen = index + 1)}>›</button
		>
	</nav>

	{#if week.note}
		<p class="week-note"><LinkedText text={week.note} /></p>
	{/if}
	{#if week.intensity}
		<p class="week-note">{describeIntensity(week.intensity)}</p>
	{/if}
	<ol>
		{#each week.days as day (day.date)}
			<li class:today={day.date === today} class:rest={day.work.length === 0 && !day.meet}>
				<p class="day">
					<strong>{formatWeekdayDate(day.date)}</strong>
					<span>{day.title}</span>
					{#if day.date === today}<span class="badge">Today</span>{/if}
				</p>
				{#if day.note}
					<p class="note"><LinkedText text={day.note} /></p>
				{/if}
				{#if day.work.length > 0}
					{#if day.work.some((item) => item.kg !== undefined)}
						<p class="bar-setup">{barLabels.gym}</p>
					{/if}
					<ul>
						{#each day.work as item, itemIndex (itemIndex)}
							<li>
								<span class="name">{item.exercise.name}</span>
								<span class="dose">
									{describeDose(item)}{#if item.rpe}&nbsp;{describeRpe(item.rpe)}{/if}
								</span>
								{#if item.kg !== undefined}
									<span class="load"
										>{describeLoad(item.kg)} <Plates kg={item.kg} setup="gym" /></span
									>
								{/if}
								{#if item.note}<span class="note"><LinkedText text={item.note} /></span>{/if}
							</li>
						{/each}
					</ul>
				{/if}
				{#if day.meet}
					<MeetDayPlan meet={day.meet} />
				{/if}
			</li>
		{/each}
	</ol>
{/if}

<style>
	.block-name {
		margin: 0 0 4px;
		font-weight: 600;
	}

	nav {
		display: flex;
		align-items: center;
		gap: 8px;
		margin: 0 0 12px;
	}

	h3 {
		flex: 1;
		margin: 0;
		font-size: 0.98rem;
		text-align: center;
	}

	nav button {
		min-width: 44px;
		min-height: 44px;
		appearance: none;
		background: #fff;
		border: 1px solid var(--border);
		border-radius: 8px;
		font: inherit;
		font-size: 1.4rem;
		line-height: 1;
		color: var(--text);
		cursor: pointer;
	}

	nav button:disabled {
		color: var(--border);
		cursor: default;
	}

	ol,
	ul {
		margin: 0;
		padding: 0;
		list-style: none;
	}

	ol > li {
		padding: 10px 12px;
		border-top: 1px solid var(--border);
	}

	ol > li.today {
		background: var(--highlight);
		border-radius: 8px;
		border-top-color: transparent;
	}

	ol > li.today + li {
		border-top-color: transparent;
	}

	p {
		margin: 0;
	}

	.day {
		display: flex;
		flex-wrap: wrap;
		align-items: baseline;
		gap: 4px 8px;
	}

	.rest .day span {
		color: var(--muted);
	}

	.badge {
		padding: 1px 7px;
		border-radius: 6px;
		background: #111827;
		color: #fff;
		font-size: 0.75rem;
		font-weight: 600;
	}

	.week-note,
	.note {
		color: var(--muted);
		font-size: 0.86rem;
		overflow-wrap: anywhere;
	}

	.bar-setup {
		margin: 4px 0 0;
		color: var(--text);
		font-size: 0.82rem;
		font-weight: 600;
	}

	.week-note {
		margin: 0 0 8px;
	}

	ul {
		margin-top: 6px;
		font-size: 0.9rem;
	}

	ul li {
		display: flex;
		flex-wrap: wrap;
		gap: 0 8px;
		padding: 2px 0;
	}

	.name {
		font-weight: 600;
	}

	.dose {
		font-variant-numeric: tabular-nums;
		white-space: nowrap;
	}

	.load {
		display: inline-flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 4px;
		font-variant-numeric: tabular-nums;
	}

	ul .note {
		flex-basis: 100%;
	}
</style>
