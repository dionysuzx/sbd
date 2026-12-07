<script lang="ts">
	import LinkedText from './LinkedText.svelte';
	import Plates from './Plates.svelte';
	import { barLabels, COLLAR_NOTE, describeLoad, isEmptyBar } from './plates.js';
	import {
		describeCount,
		describeLiftGrip,
		describeMinutesOut,
		gearFor,
		gearLabels,
		isBarWarmUp,
		type MeetDay,
		type WarmUp
	} from './training-week.js';

	type Props = { meet: MeetDay };

	let { meet }: Props = $props();

	const attemptLabels = ['Opener', '2nd', '3rd'] as const;

	function lastBarIndex(warmUps: readonly WarmUp[]): number {
		return warmUps.findLastIndex(isBarWarmUp);
	}

	function warmUpLabel(set: WarmUp, index: number, lastBar: number): string {
		if (!isBarWarmUp(set)) return set.name;
		if (isEmptyBar(set.kg)) return 'Empty bar';
		return index === lastBar ? 'Last warm-up' : 'Warm-up';
	}
</script>

<p class="setup">{COLLAR_NOTE}</p>
<p class="setup"><LinkedText text={meet.timingNote} /></p>

{#each meet.lifts as lift (lift.exercise.id)}
	{@const grip = describeLiftGrip(lift)}
	<section>
		<h4>{lift.exercise.name} <span class="bar">{barLabels.meet}</span></h4>
		{#if grip}<p class="grip">{grip}</p>{/if}
		{#if lift.note}<p class="note"><LinkedText text={lift.note} /></p>{/if}
		<table>
			<thead>
				<tr>
					<th scope="col"></th>
					<th scope="col">Load</th>
					<th scope="col">Min to opener</th>
					<th scope="col">Gear</th>
					<th scope="col">Plates</th>
				</tr>
			</thead>
			<tbody>
				{#each lift.warmUps as set, index (index)}
					<tr>
						<th scope="row">{warmUpLabel(set, index, lastBarIndex(lift.warmUps))}</th>
						<td class="load">
							{#if isBarWarmUp(set)}
								{describeLoad(set.kg)} × {describeCount(set.reps)}
							{:else}
								× {describeCount(set.reps)}
							{/if}
						</td>
						<td class="time">{describeMinutesOut(set.minutesBeforeOpener)}</td>
						<td class="gear">
							{#if isBarWarmUp(set)}
								{#each gearFor(set.kg, lift.gear) as tag (tag)}
									<span class="tag">{gearLabels[tag]}</span>
								{/each}
							{/if}
						</td>
						<td>
							{#if isBarWarmUp(set) && !isEmptyBar(set.kg)}
								<Plates kg={set.kg} setup="meet" />
							{/if}
						</td>
					</tr>
					{#if set.note}
						<tr class="sub"><td></td><td colspan="4" class="note">{set.note}</td></tr>
					{/if}
				{/each}
				{#each lift.attempts as attempt, index (index)}
					<tr class="attempt">
						<th scope="row">{attemptLabels[index]}</th>
						<td class="load">{describeLoad(attempt.kg)}</td>
						<td class="time"></td>
						<td class="gear">
							{#each gearFor(attempt.kg, lift.gear) as tag (tag)}
								<span class="tag">{gearLabels[tag]}</span>
							{/each}
						</td>
						<td><Plates kg={attempt.kg} setup="meet" /></td>
					</tr>
					{#if attempt.note}
						<tr class="sub"><td></td><td colspan="4" class="note">{attempt.note}</td></tr>
					{/if}
					{#each attempt.options as option (option.kg)}
						<tr class="sub">
							<td class="note">or</td>
							<td class="load">{describeLoad(option.kg)} <span class="note">{option.when}</span></td
							>
							<td></td>
							<td class="gear">
								{#each gearFor(option.kg, lift.gear) as tag (tag)}
									<span class="tag">{gearLabels[tag]}</span>
								{/each}
							</td>
							<td><Plates kg={option.kg} setup="meet" /></td>
						</tr>
					{/each}
				{/each}
			</tbody>
		</table>
	</section>
{/each}

<style>
	.setup {
		margin-top: 6px;
	}

	.setup,
	.note,
	.grip {
		margin-bottom: 0;
		color: var(--muted);
		font-size: 0.82rem;
	}

	.grip {
		margin-top: 2px;
		color: var(--text);
	}

	section {
		margin-top: 10px;
	}

	h4 {
		margin: 0 0 2px;
		font-size: 0.92rem;
	}

	h4 .bar {
		font-weight: 600;
		color: var(--text);
		font-size: 0.8rem;
	}

	table {
		width: 100%;
		border-collapse: collapse;
		font-size: 0.86rem;
	}

	th,
	td {
		padding: 3px 6px 3px 0;
		text-align: left;
		vertical-align: top;
	}

	th {
		font-weight: 500;
		color: var(--muted);
		white-space: nowrap;
	}

	.load,
	.time {
		font-variant-numeric: tabular-nums;
		white-space: nowrap;
	}

	.time {
		color: var(--muted);
	}

	.gear {
		white-space: nowrap;
	}

	.tag {
		display: inline-block;
		margin-right: 4px;
		padding: 0 6px;
		border-radius: 4px;
		background: #e5e7eb;
		color: #111827;
		font-size: 0.72rem;
		font-weight: 600;
	}

	.attempt th,
	.attempt .load {
		font-weight: 700;
		color: var(--text);
	}

	.attempt:first-of-type th,
	.attempt td {
		border-top: 1px solid var(--border);
	}

	.sub td {
		padding-top: 0;
	}
</style>
